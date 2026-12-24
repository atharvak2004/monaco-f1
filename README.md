# Monaco F1 portfolio

    npm install
    npm run dev      open http://localhost:5173
    npm run build    creates dist/, ready for any static host

Edit `src/content.js` to change your name, car number and colour, projects, skills and links.

| File | What it holds |
| --- | --- |
| `src/content.js` | All your text, links and car details |
| `src/track.js` | Circuit layout, hills, road width, corner speeds |
| `src/city.js` | Road surface, buildings, tunnel, harbour, gantries |
| `src/f1.js` | The car model and how it handles |
| `src/garage.js` | The 3D garage: room, turntable, camera shots |
| `src/ui.js` | Garage text panel, menu and map |
| `src/main.js` | Input, cameras, time of day, lap timer |
| `saved/island/` | The earlier island version, at `/saved/island/` while `npm run dev` runs |

Circuit centreline: [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits) (MIT).
Fonts: Bowlby One and Karla (SIL Open Font License).
Unofficial. Not affiliated with Formula 1, Ferrari or the Automobile Club de Monaco.
