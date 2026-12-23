# cs2_webradar_rush

This is a rework of the original **[cs2_webradar](https://github.com/clauadv/cs2_webradar)** project by **[clauadv](https://github.com/clauadv)**. The original radar, web app, and usermode reader come from that repository. This fork keeps that base and adds map, connection, and display upgrades.

Made by grok 4.7.

The project stays under the original [GPL-3.0 license](LICENSE).

## What this fork changes

- Community map `rush_001` (Complex) now has radar assets, and the page switches to the current room.
- `de_mirage_christmas` uses the official `de_mirage` radar, which is easier to read.
- The reader no longer keeps sending the last match snapshot after you leave a team.
- Invalid or path-like map names are rejected, so a failed map load does not stick on the page.
- Player pawn lookup prefers `m_hPlayerPawn` and checks entity serial numbers.
- Living players whose client position is dormant are drawn as black dots with a white outline. Those dots stay at the last position the game updated.

## Requirements

- Windows
- [Node.js](https://nodejs.org/en/download)
- [Visual Studio Community](https://visualstudio.microsoft.com/vs/community/) with the Desktop development with C++ workload
- [vcpkg](https://vcpkg.io/en/getting-started.html), integrated with Visual Studio
- Counter-Strike 2

## Setup

1. Clone this repository:

```bat
git clone https://github.com/xdebi1/cs2_webradar_rush.git
cd cs2_webradar_rush
```

2. Install the web app dependencies:

```bat
cd webapp
npm install
```

3. Start the web app and websocket relay. Leave this window open:

```bat
npm run dev
```

4. Open `usermode\cs2_webradar.sln` in Visual Studio.

5. If Visual Studio asks to install vcpkg packages, allow it. The project uses the included `vcpkg.json` manifest (`nlohmann-json` and `ixwebsocket`). If the packages do not install automatically, run this from the `usermode` folder:

```bat
vcpkg install
```

6. In Visual Studio, set the configuration to **release** and the platform to **x64**, then build the solution with **Ctrl + Shift + B**.

7. After the build finishes, open `usermode\release\config.json`. For local use, keep:

```json
{
    "m_ip": "localhost"
}
```

8. Start Counter-Strike 2 and join a match.

9. Run `usermode\release\usermode.exe`. Keep this window open.

10. Open [http://localhost:5173](http://localhost:5173) in your browser.

If the page says it is waiting for data, make sure CS2 is in a match, `usermode.exe` is running, and `npm run dev` is still running.

## Local use

For local use only, you can set this in `webapp\src\app.jsx`:

```js
const USE_LOCALHOST = 1;
```

The current files use `USE_LOCALHOST = 0`. That still works on the same PC, because the page uses the browser hostname when `PUBLIC_IP` is left as the placeholder text.

## Sharing with friends

1. After building, set `m_ip` in `usermode\release\config.json` to your public IP.
2. In `webapp\src\app.jsx`, keep `USE_LOCALHOST` at `0` and set `PUBLIC_IP` to your public IP.
3. Forward TCP ports `22006` and `5173` on your router.
4. Friends can open `http://YOUR_PUBLIC_IP:5173`.

## Notes

- Official maps from the original project are included.
- `rush_001` uses per-room radar images. The page picks the room from player positions.
- `aim_botz` has no top-down radar image in this fork.
- A dormant opponent is a player whose position the CS2 client is not updating. The radar shows that last known position as a black dot until the game updates the player again.
- Dead players stay at their last position.

## License

This project is licensed under the [GPL-3.0 license](LICENSE), the same license as the original [clauadv/cs2_webradar](https://github.com/clauadv/cs2_webradar) repository.
