# Chartr assignment: Fleet Studio UI prototype

A UI-only prototype of the RouteWorks by Chartr Fleet Studio page. All data is fake and nothing talks to a backend.

## Run it

Open the folder with any static server, for example:

```
python -m http.server 8742 --bind 127.0.0.1
```

Then visit http://127.0.0.1:8742.

## Files

- `index.html`: page structure (top bar, sidebar, clock strip, Gantt, key figures, Buses out modal)
- `styles.css`: design tokens and all styles
- `app.js`: sidebar, top bar dropdowns and the menu next to Re-optimise
- `gantt.js`: fake bus days, the Gantt chart, key figures and the Buses out chart
- `strip.js`: the demo/real clock that drives the Gantt time line

## A note

There's still plenty I'd love to refine and many more ideas left to explore, but for now this is where I've taken it. Honestly, this has been one of the most interesting assignments I've worked on — thank you for the opportunity.
