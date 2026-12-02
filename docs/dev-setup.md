# Developer setup: run Loomisy on your phone

There is no Android SDK on this machine (WSL2). The app runs on your phone as an **EAS development build**, and the JavaScript is served from this PC by Metro. Node version: see `.nvmrc` (26).

Agents never run `eas init`, `eas build` or any other outward-facing EAS command (see [01-context.md](01-context.md) §1.4). You do.

## One-time setup

1. Create a free Expo account (P-15). Install the CLI and log in: `npm install -g eas-cli`, then `eas login`.
2. In the worktree, run `eas init`. It creates the EAS project and writes `extra.eas.projectId` and `owner` into `app.json`. The project ID is not a secret. `owner` is your Expo username and becomes public in the repo; you may remove it. Then run `npm run format`, because `eas init` rewrites `app.json` in its own style and `npm run verify` checks formatting. Leave the change for the release step to commit.
3. Run `eas build --profile development --platform android`. Accept the offer to generate an Android keystore (EAS keeps it). EAS uploads every file in the project folder that `.gitignore` does not exclude, committed or not. Build from a clean checkout (`git status` shows nothing untracked or modified that you did not mean to send). The public repo holds no secrets and no faces, but a stray local file would be uploaded. Option, not enabled: `"cli": { "requireCommit": true }` in `eas.json` makes EAS refuse a dirty tree. The build then waits in the free-plan queue.
4. On the phone, open the build link or QR code from the build page, download the APK, allow "Install unknown apps" for the browser, and install the Loomisy development build.
5. Windows 11 22H2 or later, WSL2 mirrored networking:
   - In `%UserProfile%\.wslconfig`, add under `[wsl2]`: `networkingMode=mirrored`.
   - Run `wsl --shutdown`, then reopen WSL.
   - In an admin PowerShell, allow Metro's port only, and only from your home subnet (replace `192.168.1.0/24` with your own subnet; see Microsoft's WSL networking page for the Hyper-V firewall):

     ```powershell
     New-NetFirewallHyperVRule -Name "Loomisy-Metro" -DisplayName "Loomisy Metro 8081" -Direction Inbound -VMCreatorId '{40E0AC32-46A5-438A-A0B2-2B479E8F2E90}' -Protocol TCP -LocalPorts 8081 -RemoteAddresses 192.168.1.0/24
     ```

     `-RemoteAddresses` limits who can connect. A fixed subnet is used because we could not check here whether Hyper-V rules accept the `LocalSubnet` keyword that normal firewall rules accept; try it if you prefer. If your router uses another range, change the value.
   - Remove the rule when you no longer need it: `Remove-NetFirewallHyperVRule -Name "Loomisy-Metro"`.
   - Start Metro only on a trusted home network.
   - The phone and the PC must be on the same Wi-Fi (not a guest network that isolates devices).

## Each session

6. Run `npm start` in the worktree. The terminal shows a QR code and `http://<PC LAN IP>:8081`. If the IP is wrong (VPN, several adapters), start with `REACT_NATIVE_PACKAGER_HOSTNAME=<PC LAN IP> npm start`.
7. Open the Loomisy development build, then scan the QR code or type the URL. The placeholder screen shows. To prove the JS comes from this PC, change the placeholder text, watch Fast Refresh update the phone, then revert.
8. Rebuild (step 3) only when native config or a native package changes. JavaScript changes reach the phone through Metro.

## Fallback: tunnel

If the Wi-Fi blocks device-to-device traffic, run `npx expo login`, then `npx expo start --tunnel`, then step 7. The tunnel relays the JS bundle through Expo's servers and is slower.

## Optional

`EXPO_NO_TELEMETRY=1` in your shell turns off Expo's CLI telemetry.
