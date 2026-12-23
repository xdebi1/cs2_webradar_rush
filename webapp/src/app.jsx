import ReactDOM from "react-dom/client";
import { useEffect, useState } from "react";
import "./App.css";
import PlayerCard from "./components/PlayerCard";
import Radar from "./components/Radar";
import SettingsButton from "./components/settings";
import MaskedIcon from "./components/maskedicon";

const CONNECTION_TIMEOUT = 5000;

/* change this to '1' if you want to use offline (your own pc only) */
const USE_LOCALHOST = 0;

/* you can get your public ip from https://ipinfo.io/ip */
const PUBLIC_IP = "your ip goes here".trim();
const PORT = 22006;

const EFFECTIVE_IP = USE_LOCALHOST ? "localhost" : PUBLIC_IP.match(/[a-zA-Z]/) ? window.location.hostname : PUBLIC_IP;

const DEFAULT_SETTINGS = {
  dotSize: 1,
  bombSize: 0.5,
};

const loadSettings = () => {
  const savedSettings = localStorage.getItem("radarSettings");
  return savedSettings ? JSON.parse(savedSettings) : DEFAULT_SETTINGS;
};

const radarAssetMap = (map) => (map === "de_mirage_christmas" ? "de_mirage" : map);

const pickRushRoom = (rooms, players) => {
  if (!rooms || !Array.isArray(players)) return null;

  const vote = (includeDead) => {
    const votes = {};
    for (const player of players) {
      const pos = player && player.m_position;
      if (!pos || (!includeDead && player.m_is_dead)) continue;
      for (const [name, room] of Object.entries(rooms)) {
        const px = (pos.x - room.x) / room.scale;
        const py = (room.y - pos.y) / room.scale;
        if (px >= 0 && px <= 1024 && py >= 0 && py <= 1024) {
          votes[name] = (votes[name] || 0) + 1;
          break;
        }
      }
    }
    let best = null;
    let bestVotes = 0;
    for (const [name, count] of Object.entries(votes)) {
      if (count > bestVotes) {
        best = name;
        bestVotes = count;
      }
    }
    return best;
  };

  return vote(false) || vote(true);
};

const App = () => {
  const [playerArray, setPlayerArray] = useState([]);
  const [mapData, setMapData] = useState();
  const [localTeam, setLocalTeam] = useState();
  const [bombData, setBombData] = useState();
  const [settings, setSettings] = useState(loadSettings());
  const [bannerOpened, setBannerOpened] = useState(true)
  const [mapLoadError, setMapLoadError] = useState("");

  // Save settings to local storage whenever they change
  useEffect(() => {
    localStorage.setItem("radarSettings", JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    const fetchData = async () => {
      let webSocket = null;
      let webSocketURL = null;
      let connectionTimeout = null;
      let loadedMap = null;
      let loadedRoom = null;
      let rushRooms = null;

      if (PUBLIC_IP.startsWith("192.168")) {
        document.getElementsByClassName(
          "radar_message"
        )[0].textContent = `A public IP address is required! Currently detected IP (${PUBLIC_IP}) is a private/local IP`;
        return;
      }

      if (!webSocket) {
        try {
          if (USE_LOCALHOST) {
            webSocketURL = `ws://localhost:${PORT}/cs2_webradar`;
          } else {
            webSocketURL = `ws://${EFFECTIVE_IP}:${PORT}/cs2_webradar`;
          }

          if (!webSocketURL) return;
          webSocket = new WebSocket(webSocketURL);
        } catch (error) {
          document.getElementsByClassName(
            "radar_message"
          )[0].textContent = `${error}`;
        }
      }

      connectionTimeout = setTimeout(() => {
        webSocket.close();
      }, CONNECTION_TIMEOUT);

      webSocket.onopen = async () => {
        clearTimeout(connectionTimeout);
        console.info("connected to the web socket");
      };

      webSocket.onclose = async () => {
        clearTimeout(connectionTimeout);
        console.error("disconnected from the web socket");
      };

      webSocket.onerror = async (error) => {
        clearTimeout(connectionTimeout);
        document.getElementsByClassName(
          "radar_message"
        )[0].textContent = `WebSocket connection to '${webSocketURL}' failed. Please check the IP address and try again`;
        console.error(error);
      };

      webSocket.onmessage = async (event) => {
        let parsedData = null;
        try {
          const raw = typeof event.data === "string" ? event.data : await event.data.text();
          parsedData = JSON.parse(raw);
          if (!parsedData) {
            return;
          }
          const players = Array.isArray(parsedData.m_players) ? parsedData.m_players : [];
          setPlayerArray(players);
          setLocalTeam(parsedData.m_local_team);
          setBombData(parsedData.m_bomb);

          if (players.length === 0 && parsedData.m_map === "invalid") {
            loadedMap = null;
            setMapData(undefined);
            setMapLoadError("");
            document.body.style.backgroundImage = "";
          }
          const map = parsedData.m_map === "invalid" && loadedMap ? loadedMap : parsedData.m_map;
          const assetMap = radarAssetMap(map);
          if (map !== "invalid" && loadedMap !== map) {
            loadedMap = map;
            const mapUrl = `data/${assetMap}/data.json`;
            const response = await fetch(mapUrl);
            if (!response.ok) {
              setMapData(undefined);
              setMapLoadError(`No radar data for ${map}`);
              document.body.style.backgroundImage = "";
              return;
            }
            setMapLoadError("");
            const overview = await response.json();
            let nextMapData = { ...overview, name: assetMap };
            if (map === "rush_001") {
              loadedRoom = null;
              const roomsResponse = await fetch("data/rush_001/rooms.json");
              if (roomsResponse.ok) {
                rushRooms = await roomsResponse.json();
                const room = pickRushRoom(rushRooms, parsedData.m_players);
                if (room) {
                  loadedRoom = room;
                  nextMapData = { ...rushRooms[room], name: `rush_001/${room}` };
                }
              }
            }
            setMapData(nextMapData);
            document.body.style.backgroundImage = `url(./data/${assetMap}/background.png)`;
          }
          if (map === "rush_001" && rushRooms) {
            const room = pickRushRoom(rushRooms, parsedData.m_players);
            if (room && room !== loadedRoom) {
              loadedRoom = room;
              setMapData({ ...rushRooms[room], name: `rush_001/${room}` });
            }
          }
        } catch (error) {
          console.error(error);
        }
      };
    };

    fetchData();
  }, []);

  return (
    <div className="w-screen h-screen flex flex-col"
      style={{
        background: `radial-gradient(50% 50% at 50% 50%, rgba(20, 40, 55, 0.95) 0%, rgba(7, 20, 30, 0.95) 100%)`,
        backdropFilter: `blur(7.5px)`,
      }}
    >
      {bannerOpened && (
        <section className="w-full flex items-center justify-between p-2 bg-radar-primary">
          <span className="w-full text-center text-[#1E3A54]">
            <span className="font-medium">€4.99</span> -
            HURRACAN - Plug & play feature rich shareable CS2 Web Radar
            <a className="ml-2 inline banner-link text-[#1E3A54]" href="https://hurracan.com">Learn more</a>
          </span>
          <button onClick={() => setBannerOpened(false)} className="hover:bg-[#9BC5E4]">
            <svg width="16" height="16" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
              <path fill="#4E799F" d="M 7.21875 5.78125 L 5.78125 7.21875 L 14.5625 16 L 5.78125 24.78125 L 7.21875 26.21875 L 16 17.4375 L 24.78125 26.21875 L 26.21875 24.78125 L 17.4375 16 L 26.21875 7.21875 L 24.78125 5.78125 L 16 14.5625 Z" />
            </svg>
          </button>
        </section>
      )}
      <div className={`w-full h-full flex flex-col justify-center overflow-hidden relative`}>
        <div className={`absolute right-2.5 top-2.5 z-50`}>
          <SettingsButton settings={settings} onSettingsChange={setSettings} />
        </div>

        {bombData && bombData.m_blow_time > 0 && !bombData.m_is_defused && (
          <div className={`absolute left-1/2 top-2 flex-col items-center gap-1 z-50`}>
            <div className={`flex justify-center items-center gap-1`}>
              <MaskedIcon
                path={`./assets/icons/c4_sml.png`}
                height={32}
                color={
                  (bombData.m_is_defusing &&
                    bombData.m_blow_time - bombData.m_defuse_time > 0 &&
                    `bg-radar-green`) ||
                  (bombData.m_blow_time - bombData.m_defuse_time < 0 &&
                    `bg-radar-red`) ||
                  `bg-radar-secondary`
                }
              />
              <span>{`${bombData.m_blow_time.toFixed(1)}s ${(bombData.m_is_defusing &&
                `(${bombData.m_defuse_time.toFixed(1)}s)`) ||
                ""
                }`}</span>
            </div>
          </div>
        )}

        <div className={`flex items-center justify-evenly`}>
          <ul id="terrorist" className="lg:flex hidden flex-col gap-7 m-0 p-0">
            {playerArray
              .filter((player) => player.m_team == 2)
              .map((player) => (
                <PlayerCard
                  right={false}
                  key={player.m_idx}
                  playerData={player}
                />
              ))}
          </ul>

          {(playerArray.length > 0 && mapData && (
            <Radar
              playerArray={playerArray}
              radarImage={`./data/${mapData.name}/radar.png`}
              mapData={mapData}
              localTeam={localTeam}
              bombData={bombData}
              settings={settings}
            />
          )) || (
              <div id="radar" className={`relative overflow-hidden origin-center`}>
                <h1 className="radar_message">
                  {mapLoadError || "Connected! Waiting for data from usermode"}
                </h1>
              </div>
            )}

          <ul
            id="counterTerrorist"
            className="lg:flex hidden flex-col gap-7 m-0 p-0"
          >
            {playerArray
              .filter((player) => player.m_team == 3)
              .map((player) => (
                <PlayerCard
                  right={true}
                  key={player.m_idx}
                  playerData={player}
                  settings={settings}
                />
              ))}
          </ul>
        </div>
      </div>
    </div>
  );
};

export default App;
