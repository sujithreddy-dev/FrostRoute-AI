# Winter map sources

The five vehicle variants, branding decals, particle shaders, and pine geometry are generated locally by the project. No external model, satellite image, or texture downloads are required.

- [OpenFreeMap](https://openfreemap.org/) provides the public vector tiles in the [OpenMapTiles](https://openmaptiles.org/) schema. The roads, land cover and buildings use [OpenStreetMap contributor data under ODbL](https://www.openstreetmap.org/copyright).
- The original demo polylines in src/data/roads.json use [OSRM](https://project-osrm.org/) driving routes based on OpenStreetMap. They are local snapshots and do not indicate current road conditions.
- Elevation uses Mapzen Terrain Tiles in Terrarium encoding from the public elevation-tiles-prod bucket. See the [terrain source credits and individual licenses](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). The map uses 0.55× relief. Coverage and resolution vary.

Vehicle sizes increase slightly at intermediate zoom to keep vehicles readable. At close zoom the model dimensions are in metres. The camera follows from above and the renderer prioritizes vehicle visibility over exact occlusion. The terrain mesh cannot reproduce individual bridge decks or road cuts. Roof frost, particle snow, visibility and trees are visual simulations. Buildings without height data use an estimated height. Turn hints describe polyline bends, not verified driving instructions.

