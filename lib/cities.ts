// Where the members' map puts a city: [lon, lat]. Admins write the city in the
// sheet's "Città" column; names are matched without accents or case. A city
// not in the list can be written as "Name (lat, lon)".
const C: Record<string, [number, number]> = {
  // Italia
  roma: [12.50, 41.90], milano: [9.19, 45.46], napoli: [14.27, 40.85], torino: [7.69, 45.07], palermo: [13.36, 38.12], genova: [8.93, 44.41],
  bologna: [11.34, 44.49], firenze: [11.26, 43.77], bari: [16.87, 41.12], catania: [15.09, 37.50], venezia: [12.32, 45.44], verona: [10.99, 45.44],
  messina: [15.55, 38.19], padova: [11.88, 45.41], trieste: [13.78, 45.65], brescia: [10.21, 45.54], parma: [10.33, 44.80], modena: [10.93, 44.65],
  "reggio emilia": [10.63, 44.70], "reggio calabria": [15.65, 38.11], perugia: [12.39, 43.11], livorno: [10.31, 43.55], cagliari: [9.11, 39.22],
  foggia: [15.54, 41.46], rimini: [12.57, 44.06], salerno: [14.77, 40.68], ferrara: [11.62, 44.84], sassari: [8.56, 40.73], latina: [12.90, 41.47],
  pescara: [14.21, 42.46], bergamo: [9.67, 45.70], trento: [11.12, 46.07], bolzano: [11.35, 46.50], ancona: [13.52, 43.62], udine: [13.23, 46.06],
  pisa: [10.40, 43.72], vicenza: [11.55, 45.55], treviso: [12.24, 45.67], piacenza: [9.69, 45.05], "san dona di piave": [12.57, 45.63], ravenna: [12.20, 44.42], pordenone: [12.66, 45.96], toscana: [11.10, 43.45], lecce: [18.17, 40.35], taranto: [17.24, 40.47], como: [9.09, 45.81], varese: [8.83, 45.82], novara: [8.62, 45.45],
  "l'aquila": [13.40, 42.35], potenza: [15.80, 40.64], campobasso: [14.66, 41.56], aosta: [7.32, 45.74], viterbo: [12.11, 42.42], grosseto: [11.11, 42.76],
  // Romania
  bucuresti: [26.10, 44.43], bucarest: [26.10, 44.43], bucharest: [26.10, 44.43], "cluj-napoca": [23.59, 46.77], cluj: [23.59, 46.77], timisoara: [21.23, 45.75],
  iasi: [27.59, 47.16], constanta: [28.63, 44.18], craiova: [23.80, 44.32], brasov: [25.60, 45.65], galati: [28.05, 45.44], ploiesti: [26.02, 44.94],
  oradea: [21.92, 47.07], braila: [27.96, 45.27], arad: [21.31, 46.17], pitesti: [24.87, 44.86], sibiu: [24.15, 45.79], bacau: [26.91, 46.57], suceava: [26.25, 47.65],
  // España
  madrid: [-3.70, 40.42], barcelona: [2.17, 41.39], valencia: [-0.38, 39.47], sevilla: [-5.98, 37.39], siviglia: [-5.98, 37.39], zaragoza: [-0.89, 41.65],
  malaga: [-4.42, 36.72], murcia: [-1.13, 37.99], palma: [2.65, 39.57], bilbao: [-2.93, 43.26], alicante: [-0.48, 38.35], cordoba: [-4.78, 37.89],
  valladolid: [-4.72, 41.65], vigo: [-8.72, 42.24], gijon: [-5.66, 43.53], granada: [-3.60, 37.18], "a coruna": [-8.41, 43.36], vitoria: [-2.67, 42.85],
  "las palmas": [-15.42, 28.10], "santa cruz de tenerife": [-16.25, 28.47], pamplona: [-1.64, 42.81], santander: [-3.81, 43.46], tarragona: [1.25, 41.12],
  // Emirati
  dubai: [55.27, 25.20], "abu dhabi": [54.37, 24.45], sharjah: [55.39, 25.35], "al ain": [55.76, 24.21], ajman: [55.44, 25.41], "ras al khaimah": [55.94, 25.79], fujairah: [56.33, 25.13],
};
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();

/** City name and position, or null when unknown. "Name (lat, lon)" sets the position by hand. */
export function locate(city?: string): { name: string; lon: number; lat: number } | null {
  if (!city) return null;
  const m = city.match(/^(.*?)\s*\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)\s*$/);
  if (m) return { name: m[1].trim(), lat: +m[2], lon: +m[3] };
  const p = C[norm(city).replace(/\s*,.*$/, "")];
  return p ? { name: city.replace(/\s*,.*$/, "").trim(), lon: p[0], lat: p[1] } : null;
}
