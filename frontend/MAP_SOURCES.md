# Winter map sources

The five vehicle variants, branding decals, particle shaders, and pine geometry are generated locally by the project. No external model, satellite image, or texture downloads are required.

- [OpenFreeMap](https://openfreemap.org/) provides the public vector tiles in the [OpenMapTiles](https://openmaptiles.org/) schema. The roads, land cover and buildings use [OpenStreetMap contributor data under ODbL](https://www.openstreetmap.org/copyright).
- The original demo polylines in ../shared/data/roads.json use [OSRM](https://project-osrm.org/) driving routes based on OpenStreetMap. They are local snapshots and do not indicate current road conditions.
- Elevation uses Mapzen Terrain Tiles in Terrarium encoding from the public elevation-tiles-prod bucket. See the [terrain source credits and individual licenses](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). The map uses 0.55× relief. Coverage and resolution vary.

Vehicle sizes increase slightly at intermediate zoom to keep vehicles readable. At close zoom the model dimensions are in metres. The camera follows from above and the renderer prioritizes vehicle visibility over exact occlusion. The terrain mesh cannot reproduce individual bridge decks or road cuts. Roof frost, particle snow, visibility and trees are visual simulations. Buildings without height data use an estimated height. Turn hints describe polyline bends, not verified driving instructions.


## Local optimization network

The derivative database in `../shared/data/roadNetwork.json` is © OpenStreetMap contributors, made available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). See [OpenStreetMap copyright and attribution](https://www.openstreetmap.org/copyright). The extract was prepared on 17 December 2026 from the OpenStreetMap API 0.6 map endpoint. No runtime routing API is used.

Five overlapping or adjoining extracts cover the Shimla, Sanjauli, Dhalli, Kufri, Kasumpti, Boileauganj and Chotta Shimla corridors. The bounding boxes in west, south, east, north order are

- 77.132, 31.089, 77.166, 31.123
- 77.166, 31.091, 77.190, 31.122
- 77.188, 31.096, 77.221, 31.118
- 77.163, 31.070, 77.210, 31.096
- 77.221, 31.084, 77.278, 31.120

The graph retains shape points as nodes. There are 22,840 nodes and 45,678 directed edges over 474 distinct OSM ways. A node count is not an intersection count. The graph includes isolated subnets and can miss paths beyond the extract. A failed search means unreachable within these data and constraints.

### Topology and permissions

The points dictionary uses OSM node IDs and [longitude, latitude]. Ways store [way ID, road class, direction, truck access flag, numeric speed limit or zero, ordered node IDs]. Direction 0 allows both directions, 1 follows the node order, and -1 reverses it. The paths array aligns each original vehicle polyline with graph IDs.

Roads join by shared OSM node ID. Crossings without a shared node stay separate. Original OSRM geometry was matched at six decimal places, resolving rounding differences only along adjacent way nodes. Five negative IDs split existing road edges at depot or destination points. All original directed paths are checked in the automated suite. A moving vehicle adds a temporary source on its current edge with only legal outgoing directions. Reverse movement is modeled on two-way roads. Intersection turn restrictions, signs, U-turn regulations, conditional permissions and real-time conditions are outside this simulation.

The extract filters motor roads by class, construction, area and common access restrictions. It honors tagged one-way and reverse direction, including implicit roundabout and motorway defaults. The truck filter considers goods/HGV access and numeric height, width and weight limits using demonstration thresholds of 3.8 m, 2.5 m and 7.5 t. No retained edge in this snapshot triggered that extra truck exclusion. Map coverage and access tags are incomplete. Do not use these routes for real dispatch.

### Costs and replay

- Segment length uses the haversine formula with a 6,371 km Earth radius. Travel time in seconds equals 3,600 times length in km divided by effective km/h.
- Prototype speed caps in km/h are 65 motorway, 50 trunk, 45 primary, 40 secondary, 35 tertiary, 26 residential, 16 service, 12 living street and 30 otherwise. Numeric tagged limits and vehicle base speed further cap these values. Global weather multiplies speed once. Local speed factors can be supplied separately.
- Fastest minimizes seconds. Shortest minimizes km. Winter-Aware minimizes seconds plus configured costs per km on selected OSM ways. Snow adds 80, road hazard 100, congestion 35 and risk 55 seconds per km. These synthetic preferences do not add physical travel time. The default local penalty set is empty. Closed segments are excluded in both directions.
- The replay samples rendered roads and points from the actual heap settlement trace. Its clock is independent of the journey clock. Comparison values are estimates at preview time. Applying runs the chosen search again from the current vehicle position.
- Routing is independent of online tile availability. Basemap, terrain and buildings still depend on the external tile sources described above.
