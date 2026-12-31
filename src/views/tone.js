/* A phone plays its standard sound for every website app, and no website may change that. The person can, once: this saves a sound and says where it goes. */
import { html, btn, ib, icon } from "../ui.js";
import { S, ui, save, draw, toast } from "../store.js";
import { SOUNDS, asFile } from "../sounds.js";
import { download } from "../media.js";
import { notify, rings, android } from "../mailbox.js";
import { installed } from "../phone.js";
import { NAME } from "../name.js";
import { soundPick } from "./write.js";

export const openTone = () => { ui.tone = true; draw(); };
const done = () => { S.toned = true; save(); draw(); };
/* for whoever had notifications before there was a guide. Shown until it was opened or closed once */
const due = () => android && rings() && !S.toned;
export const toneCard = (small) => !due() ? "" : small ? html`<div class="offer">${icon("music-note")}<p>Give ${NAME} its own notification sound?</p>${btn("Show me", () => { ui.tone = true; done(); }, { k: "main" })}${ib("x", "Don't ask again", done)}</div>`
  : html`<div class="put-home">${icon("music-note")}<div><strong>Give ${NAME} its own notification sound</strong><p>That way you'll know a nudge when you hear one.</p></div>${btn("Show me", () => { ui.tone = true; done(); }, { k: "main" })}${ib("x", "Don't show this again", done)}</div>`;
/* Android lets a web page open the list of apps, but not the page of one app */
const APPS = "intent:#Intent;action=android.settings.MANAGE_APPLICATIONS_SETTINGS;end";
const opening = () => { ui.toneStuck = false; setTimeout(() => { if (ui.tone && !document.hidden && document.hasFocus()) { ui.toneStuck = true; draw(); } }, 1800); };
export const toneBox = () => {
  if (!ui.tone) return "";
  const shut = () => { ui.tone = ui.toneStuck = false; draw(); }, n = SOUNDS[S.tone] ? S.tone : S.sound;
  return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && shut()}><div class="dlg" role="dialog" aria-modal="true" aria-label="Notification sound"><header><h2>A sound of its own</h2>${ib("x", "Close", shut)}</header>
    <p>Your phone uses its default sound for ${NAME} until you choose a different one. You only have to do this once.</p>
    <ol class="steps"><li><strong>Save a sound to this phone</strong>${soundPick("Sound", n, "The one you nudge with", (v) => { S.tone = v || S.sound; save(); draw(); }, { own: S.sound })}${btn("Save the sound", async () => { download(await asFile(n), `${NAME} ${n}.wav`); toast("It's in your Downloads folder."); }, { i: "download-simple", k: "main" })}</li>
      <li><strong>On a Samsung phone, move it to the Notifications folder</strong><span>Samsung phones only list the sounds that are in that folder. Open the My Files app and tap Downloads. Press and hold “${NAME} ${n}”, then tap Move. Go to Internal storage, open the Notifications folder and tap Move here.</span><span>If there's no Notifications folder, create one in Internal storage with exactly that name.</span><span>On other phones you can skip this step.</span></li>
      <li><strong>Open the phone's settings</strong><span>${installed() ? `You'll see a list of your apps. Tap ${NAME}, then Notifications.` : `You'll see a list of your apps. ${NAME} isn't installed on this phone, so tap your browser there, then Notifications.`}</span><a class="b main" href=${APPS} @click=${opening}>${icon("gear-six")}Open settings</a>${ui.toneStuck ? html`<span class="stuck" role="status">The app couldn't open your phone's settings. Try the test below instead.</span>` : ""}<span>You can also send yourself a test notification, press and hold it, then tap Settings or the gear.</span>${btn("Send a test", () => notify(`${NAME} test`, { body: "Press and hold this to choose its sound.", tag: "test" }, () => {}).catch(() => {}), { i: "bell" })}</li>
      <li><strong>Choose the sound</strong><span>Tap the notification category, usually called “General”. Then tap Sound.</span><span>On a Samsung phone, look for “${NAME} ${n}” in the list. If it isn't there yet, restart your phone and look again.</span><span>On other phones, tap the plus sign and pick the file you saved.</span></li></ol>
    <p class="hint">If you have a Samsung phone and don't see any categories, go to Settings, Notifications, Advanced settings and turn on “Manage notification categories for each app”.</p><div class="row end">${btn("Done", shut)}</div></div></div>`;
};
