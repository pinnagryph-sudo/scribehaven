/* A phone plays its standard sound for every website app, and no website may change that. The person can, once: this saves a sound and says where it goes. */
import { html, btn, ib } from "../ui.js";
import { S, ui, save, draw, toast } from "../store.js";
import { SOUNDS, asFile } from "../sounds.js";
import { download } from "../media.js";
import { notify } from "../mailbox.js";
import { NAME } from "../name.js";
import { soundPick } from "./write.js";

export const openTone = () => { ui.tone = true; draw(); };
export const toneBox = () => {
  if (!ui.tone) return "";
  const shut = () => { ui.tone = false; draw(); }, n = SOUNDS[S.tone] ? S.tone : S.sound;
  return html`<div class="veil" @click=${(e) => e.target === e.currentTarget && shut()}><div class="dlg" role="dialog" aria-modal="true" aria-label="Notification sound"><header><h2>A sound of its own</h2>${ib("x", "Close", shut)}</header>
    <p>Your phone uses its standard sound for ${NAME} until you choose another. You only have to do this once.</p>
    <ol class="steps"><li><strong>Save a sound to this phone</strong>${soundPick("Sound", n, "The one you nudge with", (v) => { S.tone = v || S.sound; save(); draw(); }, { own: S.sound })}${btn("Save the sound", async () => { download(await asFile(n), `${NAME} ${n}.wav`); toast("It's in your downloads."); }, { i: "download-simple", k: "main" })}</li>
      <li><strong>Open the phone's settings for ${NAME}</strong><span>Send yourself a test, press and hold it, then tap Settings or the gear.</span>${btn("Send a test", () => notify(`${NAME} test`, { body: "Press and hold this to choose its sound.", tag: "test" }, () => {}).catch(() => {}), { i: "bell" })}</li>
      <li><strong>Choose the sound</strong><span>Open the notification category, usually called “General”. Tap Sound, then the plus sign, and pick the file you saved.</span></li></ol>
    <p class="hint">No categories on a Samsung phone? Go to Settings, Notifications, Advanced settings and turn on “Manage notification categories for each app”.</p><div class="row end">${btn("Done", shut)}</div></div></div>`;
};
