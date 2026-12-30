# Folder Sync

Choose a folder on each device, see every difference, and copy what is missing or newer straight between the two browsers on your network. Nothing is uploaded, and nothing is ever deleted.

> Keep a folder the same on two computers. Compare both folders, review every change, and copy files directly between the browsers on your network. No upload, no account, nothing deleted.

Folder comparison and file copying directly between two approved browsers, encrypted, with no relay. Internet introductions carry setup metadata, never files, file names or listings. Nothing is ever deleted.

## Files travel **directly between your two devices**, encrypted. Nothing is uploaded; an introduction service connects the browsers.

You choose a folder on each device and approve the device that joins. The two browsers then compare file names, sizes and dates over an encrypted connection made directly between them, and copy the files you agree to, without any server in between. There is no relay, so both devices need to share a network they can reach each other on. Pairing uses an internet introduction service that sees setup metadata, never a file, a file name or the comparison. A received file replaces the old one only once all of it has arrived, and nothing is ever deleted. Stop, or close either page, to end the session.

- ✓ Approval required
- ✓ Encrypted, device to device
- ✗ No upload
- ✗ No relay
- ✗ Never deletes

## How to sync a folder between two devices

1. **Open this tool on both devices.** Use Chrome, Edge or most other Chromium browsers on a computer for a folder that can both send and receive. Firefox and Safari can send a folder, and receive into a ZIP. Put both devices on the same Wi-Fi, Ethernet or phone hotspot, and keep internet access available for the introduction.
2. **Choose the folder on each device.** Choose a folder, and allow the browser to change it if this device should receive files. Pick what each device does: Send and receive, Send only, or Receive only. System files, temporary copies and names one of Windows, macOS or Linux cannot store are left out and listed.
3. **Start on one device, join from the other.** Choose Start a sync, then open the sync link on the other device, or have it choose Find connections and Join if you showed the sync in Available connections. Approve the request you recognise; nothing about either folder is sent before you do.
4. **Check the comparison.** Both devices list every difference: files only on one side, files newer on one side, and files that differ but carry the same date. Each row shows the default, which you can change: send it, copy it here, or leave it alone. Nothing is deleted, so a file you removed on purpose should be left alone or removed on both devices.
5. **Sync, then compare again later.** Choose Sync now on either device. Both show progress, and a file replaces its older copy only once all of it has arrived. Afterwards both folders are read again and compared. Keep both pages open to sync again later, or stop and start a new session whenever you need one.

## The longer version

[How to sync a folder between two computers without the cloud](https://abox.tools/guides/sync-a-folder-between-two-computers/): Keep a folder the same on two computers by comparing them in the browser and copying files directly across your network. No upload, no account, and nothing deleted.

## Also in the box

- [Local Walkie-Talkie](https://abox.tools/walkie-talkie/): Start a named channel, then hold to talk or speak hands-free. Connect directly on your local network, or choose Cloud relay for listeners over the internet.
- [Voice Oncall](https://abox.tools/voice-oncall/): Open a pager and hear live voice from people who connect. Use Direct on your local network or choose Cloud relay over the internet, with a password and individual mute or remove controls.
- [Remote Camera](https://abox.tools/remote-camera/): Open a camera on one device and watch it in another browser, with optional viewer approval. Choose Direct or Cloud relay for encrypted live video.
- [Share a Browser Tab](https://abox.tools/share-tab/): Choose a tab on your computer and let one approved viewer watch it using Direct or Cloud relay. Invite by link, network discovery or a private group. No extension, sound or remote control.

## Questions

### Are my files uploaded anywhere?

No. Files, file names and folder listings travel an encrypted connection made directly between your two browsers, and there is no relay. The introduction service that connects the browsers sees setup metadata such as the room code and IP addresses, never what is in either folder.

### Does it delete files that I deleted on the other device?

No, never. Without a record of the last sync, a file missing on one device looks exactly like a new file on the other, and guessing wrong would destroy somebody's work. A file missing on one side is offered to it; set its row to Leave it alone, or delete it on both devices.

### Which copy wins when a file changed on both devices?

By default the copy with the later modification date replaces the older one, and the row says which way it goes. You can change any row before syncing. Two different copies with exactly the same date are left alone until you choose. Files with the same size and different dates are compared by content first, so identical copies are never sent again.

### Which browsers can use it?

Chrome, Edge and most other Chromium browsers on a computer can read a folder and write into it. Firefox and Safari can choose a folder to send from, and receive files as a ZIP to unpack yourself, up to 512 MB. A browser that cannot choose folders at all, as on most phones, can only receive as a ZIP.

### Do the two devices need to be on the same network?

Yes. Files cross directly between the devices, so they need a network on which they can reach each other: the same Wi-Fi, Ethernet or phone hotspot. Both also need internet access for the introduction. Guest networks, client isolation, firewalls and VPNs can block the connection. There is no relay for devices on different networks.

### Can someone else join my sync?

Only with your approval. A sync link or a listed invitation code lets a device ask to join, and you approve or turn away each request before anything about your folder is sent. One device at a time can sync with yours. A note in the request is self-chosen text, so recognise the device and the moment before approving.

### Can I stop the other device from changing my folder?

Yes. Set this device to Send only before starting: the other device can copy files from your folder but cannot write into it, and this page refuses any plan that would. Receive only works the other way round: files come in and none of yours are sent, though your file list is still compared.

### What happens if the connection drops mid-sync?

Files that arrived whole are kept. A file still in transit is discarded, and its older copy, if there was one, is left exactly as it was, because a received file replaces the old one only once every byte has arrived. Connect again and compare: the next plan picks up what is still missing.

### Why do synced files show today's date?

A web page can write a file's contents but cannot set the date it was last changed, so a received file is dated when it was written. The next comparison checks the contents of files that match in size but not in date, and treats identical copies as already in sync.

### Is there a limit to the folder size?

Each folder can hold up to 50,000 files. Writing into a folder streams each file to disk, so large files are fine. Receiving into a ZIP keeps the files in memory and stops at 512 MB. Very deep or very long paths, and names one of Windows, macOS or Linux cannot store, are left out and listed.

### What does the connection service learn?

The rendezvous sees the invitation code, IP addresses, connection times, WebRTC descriptions and candidates. If the host opts into discovery, its selected network or private group can see the random invitation code. Private group codes are sent to the service to authenticate their directory; sync links omit them. Cloudflare retains introduction request metadata for seven days. File names, listings, fingerprints, files, notes and approvals use the encrypted peer connection.

## How the privacy claim is verifiable

- **You choose the folders, then approve the device.** Each device chooses its own folder in the browser's own picker, and this page can reach nothing outside it. The device that starts the sync approves the device that joins before anything about either folder is sent: the first peer connection carries only an encrypted control channel and the joining device's request, with an optional note. A note is self-chosen text, not verified identity. One device at a time can sync with the host, with up to four requests waiting. The joining browser stores a random approval receipt locally and presents it only over the encrypted peer channel, so it can reconnect to the same session without another approval. Stopping the sync, or disconnecting that device, revokes it.
- **The other device sees your file list, and the files you sync.** Once approved, each device sends the other the path, size and last-modified date of every file in its chosen folder, so the two can be compared. That includes files that will not be copied. When two files have the same size but different dates, each device reads its own copy and sends a fingerprint of its contents, not the contents. Files themselves are sent only when Sync now is pressed, and only those in the plan both devices' settings allow. A device set to Send only accepts no files; a device set to Receive only sends none. The other device keeps whatever it receives.
- **Files cross directly between the devices, encrypted.** Listings, fingerprints and files travel an encrypted WebRTC connection made directly between the two browsers. Only host connection addresses are accepted, no public STUN server is configured, and there is no relay, so nothing passes through a server on the way. Both devices need a network on which they can reach each other: the same Wi-Fi, Ethernet or phone hotspot. Guest-network isolation, firewalls, VPN routes and browser local-network permissions can prevent a connection. Host addresses can include public interfaces or follow a VPN route, so this does not prove that traffic stays inside a building.
- **Pairing exposes setup metadata to the introduction service.** Starting or joining opens a WebSocket to `rendezvous.abox.tools`. The service sees the random room code, IP addresses, connection times, WebRTC descriptions and ICE candidates; these setup messages are not hidden from it. File names, listings, fingerprints, files, notes and approval decisions travel the encrypted peer connection. No room content is written to storage. Cloudflare, which runs the service, keeps connection logs for seven days containing request metadata such as the code, address and time. Internet access is required for discovery and connection setup.
- **Discovery is optional and lists only the invitation code.** Show in Available connections is off by default. Check it before starting to publish the random invitation code; it stays fixed until you stop. Another device chooses Find connections to see it. No folder name, file name or file count is listed. The service groups this tool's pages by public IPv4 address or IPv6 /64 subnet and website origin, so shared carrier gateways or VPNs can include strangers and different routes can hide nearby devices. A private group instead uses the same random group code on each device; the service receives the code to authenticate that directory, and this tool neither saves it nor puts it in sync links. Anyone with the group code can see listed sessions, and approval still applies.
- **Writes are whole or not at all, and nothing is deleted.** A received file is written to a temporary copy beside it, and replaces the old file only once every byte has arrived, so a cancelled or broken sync leaves no half-written file. A file that did not exist before an interrupted write is removed again. Nothing in either folder is ever deleted. Writing gives a file today's date, because a web page cannot set the date a file was changed. In browsers that cannot write into a folder, received files are collected in this page's memory and saved as one ZIP when you choose to save it.
- **Invitations are visible to page scripts.** A session uses a fresh random link. Possessing it permits a connection attempt, and approval still controls what happens next. This page has the site's usual Google advertising and measurement scripts. The tool does not deliberately pass file names, listings or files to them, but scripts running in the page can read its address and same-page state, including a link code. Treat the expected device's request and your approval as the admission step.

**Check it yourself.** None of the above has to be taken on trust. This page is generated from the templates and config in the repository by a build script you can read and run yourself, and the result is committed to the `dist` branch — so you can diff what is served against what a build of the sources produces: https://github.com/A-Box-of-Tools/website

The files worth reading first are `config/site.toml` for the Content-Security-Policy, `src/plan.js` for how two listings become the list of differences and why nothing is deleted, `src/transfer.js` for the acknowledged transfer that keeps a large file out of memory, `src/folder.js` for the writes that replace a file only once it is whole, and `src/session.js` for approval before either folder is compared. The introduction service is published beside the tool under `workers/rendezvous/`
