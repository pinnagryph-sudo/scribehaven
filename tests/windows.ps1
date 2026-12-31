# Tries the installer on a real Windows: Defender, installing over the version people have now, opening it, their data, and removing it.
param([string]$zip)
$ErrorActionPreference = "Stop"; $script:bad = 0
function Ok($name, $good, $more = "") { if ($good) { Write-Host "  ok   $name" } else { Write-Host " FAIL  $name $more"; $script:bad++ } }
$dir = "$env:LOCALAPPDATA\Programs\Scribehaven"; $exe = "$dir\Scribehaven.exe"; $data = "$env:APPDATA\Scribehaven"
Expand-Archive $zip here-new -Force; $new = (Resolve-Path here-new\Scribehaven-Setup.exe).Path
Invoke-WebRequest "https://pinnagryph-sudo.github.io/scribehaven/Scribehaven-Windows.zip" -OutFile old.zip; Expand-Archive old.zip here-old -Force; $old = (Get-ChildItem here-old\*.exe | Select-Object -First 1).FullName

Write-Host "Defender"
$mp = (Get-ChildItem "$env:ProgramData\Microsoft\Windows Defender\Platform\*\MpCmdRun.exe" -ErrorAction SilentlyContinue | Sort-Object FullName | Select-Object -Last 1).FullName; if (!$mp) { $mp = "$env:ProgramFiles\Windows Defender\MpCmdRun.exe" }
try { Set-MpPreference -MAPSReporting Advanced -CloudBlockLevel High -CloudExtendedTimeout 50 -DisableBlockAtFirstSeen $false; Set-MpPreference -DisableRealtimeMonitoring $false -DisableBehaviorMonitoring $false -DisableIOAVProtection $false; (Get-MpPreference).ExclusionPath | ForEach-Object { Remove-MpPreference -ExclusionPath $_ }; Start-Sleep 8 } catch { Write-Host "  cloud: $_" }
& $mp -SignatureUpdate | Select-Object -Last 2 | Out-Host
try { Get-MpComputerStatus | Format-List AMServiceEnabled, AntivirusEnabled, RealTimeProtectionEnabled, BehaviorMonitorEnabled, AntivirusSignatureVersion, AMEngineVersion | Out-Host } catch { Write-Host "  status: $_" }
& $mp -ValidateMapsConnection | Out-Host
function Scan($f) { $o = & $mp -Scan -ScanType 3 -File $f -DisableRemediation; $c = $LASTEXITCODE; Write-Host ("  " + (Split-Path $f -Leaf) + " -> $c"); $o | Where-Object { $_ -match "Threat|found|error" } | ForEach-Object { Write-Host "     $_" }; $c }
# a harmless file that every scanner has to report, to know that the scan works at all
$t = 'X5O!P%@AP[4\PZX54(P^)7CC)7}$' + 'EICAR-STANDARD-ANTIVIRUS' + '-TEST-FILE!$H+H*'; [IO.File]::WriteAllText("$PWD\known.txt", $t)
Ok "the scan finds a file it has to find" ((Scan "$PWD\known.txt") -eq 2)
Write-Host "  the one people have now:"; Scan $old | Out-Null
Ok "nothing found in the new installer" ((Scan $new) -eq 0)

function Open-It($what) {
  $p = Start-Process $exe -PassThru; $w = $null
  foreach ($i in 1..40) { Start-Sleep 1; $w = Get-Process Scribehaven -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle } | Select-Object -First 1; if ($w -and $i -gt 12) { break } }
  Ok "$what opens" ([bool]$w); $w
}
function Shut { Get-Process Scribehaven -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 3 }
function Files { (Get-ChildItem $data -Recurse -File | Sort-Object FullName | ForEach-Object { $_.FullName + " " + (Get-FileHash $_.FullName).Hash }) -join "`n" }
Write-Host "Over the version people have now"
$p = Start-Process $old -ArgumentList "/S" -PassThru -Wait; Ok "the current one installs" (Test-Path $exe) "code $($p.ExitCode)"
$null = Open-It "the current one"; Ok "it keeps its data in the folder we expect" (Test-Path $data)
Set-Content "$data\kept.txt" "still here"
$p = Start-Process $new -ArgumentList "/S" -PassThru -Wait; Ok "it won't install over an app that is open" ($p.ExitCode -ne 0) "code $($p.ExitCode)"
Ok "and leaves that alone" ((Test-Path $exe) -and (Test-Path "$dir\resources\app.asar"))
Shut; $before = Files; $p = Start-Process $new -ArgumentList "/S" -PassThru -Wait; Ok "the new one installs" ($p.ExitCode -eq 0) "code $($p.ExitCode)"
Ok "the stories' folder is untouched" ($before -and $before -eq (Files))
Ok "icons on the desktop and in the Start menu" ((Test-Path "$([Environment]::GetFolderPath('Desktop'))\Scribehaven.lnk") -and (Test-Path "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Scribehaven.lnk"))
$w = Open-It "the new one"; Write-Host "  title: $($w.MainWindowTitle)"
Add-Type -AssemblyName System.Windows.Forms, System.Drawing; $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = New-Object Drawing.Bitmap $b.Width, $b.Height; [Drawing.Graphics]::FromImage($i).CopyFromScreen(0, 0, 0, 0, $i.Size); $i.Save("$PWD\picture.png")
Shut
Ok "nothing found in what it installed" ((Scan $dir) -eq 0)
$seen = @(Get-MpThreatDetection -ErrorAction SilentlyContinue | Where-Object { "$($_.Resources)" -notmatch "known.txt" }); $seen | ForEach-Object { Write-Host "  reported: $($_.ThreatID) $($_.Resources)" }
Ok "Defender reported nothing about the new one while it ran" (!($seen | Where-Object { "$($_.Resources)" -match "here-new|Programs.Scribehaven" }))
Write-Host "Removing it"
Start-Process "$dir\Uninstall Scribehaven.exe" -ArgumentList "/S" -Wait; foreach ($i in 1..30) { if (!(Test-Path $exe)) { break }; Start-Sleep 1 }
Ok "the program is gone, the stories aren't" (!(Test-Path $exe) -and (Test-Path "$data\kept.txt"))
if ($script:bad) { Write-Host "$script:bad didn't work"; exit 1 }; Write-Host "All good"; exit 0
