// The map's flat plane: one unit is 5 meters, y grows southward.
export const BOX = [-124.8, 46.6, -121.3, 49]
const [W, , , N] = BOX, ACROSS = 111320 * Math.cos(47.6 * Math.PI / 180) / 5, DOWN = 111200 / 5
export const project = (lon, lat) => [Math.round((lon - W) * ACROSS), Math.round((N - lat) * DOWN)]
