#!/usr/bin/env python3
"""Drawing data of a DCS theatre for the Intel map (Tommy 8/12/2026: every DCS map, not only the Gulf).

  python3 scripts/maps/build_theatre.py <id|all> --data <dir>

<dir> holds the downloaded sources (nothing is fetched from here except elevation tiles):
  ne/ne_10m_land.geojson, ne/ne_10m_minor_islands.geojson, ne/ne_10m_admin_0_boundary_lines_land.geojson
      Natural Earth 10m (public domain), github.com/nvkelso/natural-earth-vector/geojson
  pydcs/  a clone of github.com/pydcs/dcs (airports: names, DCS positions, runway headings)
  oly/frontend/server/databases/airbases/*.json  DCS Olympus (GPLv3): ICAO and runway lengths
  runways.csv, airports.csv  OurAirports (public domain): real runway ends
Elevation: AWS Terrain Tiles (Terrarium, public data) for the relief image, cached in <dir>/dem.

Writes public/maps/<id>/geo.json (coast, borders, airfields in map units of 100 m), airfields.json
({name: {icao, rw: [[lat1, lon1, lat2, lon2, length_ft, width_ft]]}}) and rilievo.webp (500 m/px,
the same shading as the live relief in components/ops/IntelMap.tsx), and prints the THEATRES entry
for lib/dcs-maps.ts. Navaids come apart, from the game's beacons.lua: scripts/maps/navaids.mjs.
"""
import csv, io, json, math, os, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import shapely
from PIL import Image
from shapely.geometry import shape, box, mapping, Polygon, MultiPolygon, LineString, MultiLineString
from shapely.ops import transform
import warnings; warnings.filterwarnings("ignore", category=DeprecationWarning)

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# tm: pydcs dcs/terrain/<t>/projection.py (Iraq is not in pydcs: fitted to its own beacons.lua, which
# gives DCS x/z and lat/lon, by other projects; check it with the file). corners: DCS Olympus mapBounds
# (frontend/react/src/constants/constants.ts), two opposite corners of the DCS map, lat/lon.
THEATRES = {
    "pg": dict(names=["golfo persico", "persian gulf", "persiangulf", "golfo"], pydcs="persiangulf", oly="persiangulf",
               tm=(57, 75755.99999999645, -2894933.0000000377), corners=((21.729393, 47.572675), (33.131584, 64.7313594))),
    "caucaso": dict(names=["caucaso", "caucasus"], pydcs="caucasus", oly="caucasus",
                    tm=(33, -99516.9999999732, -4998114.999999984), corners=((39.6170191, 27.634935), (47.3907982, 49.3101946))),
    "siria": dict(names=["siria", "syria"], pydcs="syria", oly="syria",
                  tm=(39, 282801.00000003993, -3879865.9999999935), corners=((31.8472222, 29.8975), (37.7177778, 42.3716667))),
    "marianne": dict(names=["marianne", "isole marianne", "mariana", "marianas", "mariana islands", "marianaislands"], pydcs="marianaislands", oly="marianas",
                     tm=(147, 238417.99999989968, -1491840.000000048), corners=((10.5777778, 135.7477778), (22.5127778, 149.5427778))),
    "nevada": dict(names=["nevada", "nttr"], pydcs="nevada", oly="nevada",
                   tm=(-117, -193996.80999964548, -4410028.063999966), corners=((34.4037128, -119.7806729), (39.7372411, -112.1130805))),
    "falkland": dict(names=["falkland", "falklands", "south atlantic", "atlantico del sud", "atlantico meridionale"], pydcs="falklands", oly="falklands",
                     tm=(-57, 147639.99999997593, 5815417.000000032), corners=((-49.097217, -79.418267), (-56.874517, -43.316433))),
    "normandia": dict(names=["normandia", "normandy"], pydcs="normandy", oly="normandy",
                      tm=(-3, -195526.00000000204, -5484812.999999951), corners=((50.44, -3.29), (48.12, 3.7))),
    "manica": dict(names=["manica", "the channel", "thechannel", "channel", "canale della manica"], pydcs="thechannel", oly="thechannel",
                   tm=(3, 99376.00000000288, -5636889.00000001), corners=None),
    "sinai": dict(names=["sinai", "sinaimap"], pydcs="sinai", oly="sinaimap",
                  tm=(33, 169221.9999999585, -3325312.9999999693), corners=((34.312222, 28.523333), (25.946944, 36.897778))),
    "afghanistan": dict(names=["afghanistan"], pydcs="afghanistan", oly="afghanistan",
                        tm=(63, -300150.0, -3759657.0), corners=((36.22, 61.21), (30.42, 68.05)),
                        # Olympus' corners cut half the map (Tommy 8/12): pydcs north/west/east, which hold every
                        # beacon of the game's beacons.lua (Dushanbe, Zahedan, Gilgit, Sheikhupura); south = Zahedan - 30 km
                        bounds=dict(s=-528490, n=532000, w=-534000, e=757000)),
    "iraq": dict(names=["iraq"], pydcs=None, oly=None, game="iraq-airfields.json",
                 tm=(45, 72290.00000004497, -3680057.0), corners=None),
    "germania": dict(names=["germania", "germany", "germany cw", "germanycw", "germania guerra fredda", "cold war germany"], pydcs="germany", oly=None,
                     tm=(21, 35427.619999985734, -6061633.128000011), corners=((54.724620, 5.570068), (49.282140, 16.413574))),
    "kola": dict(names=["kola", "penisola di kola"], pydcs="kola", oly="kola",
                 tm=(21, -62702.00000000087, -7543624.999999979), corners=((73, 11), (64, 43))),
}
# Where the game has objects (scenery, airfields), km of DCS x south..north and y west..east, in 20 km
# cells. Read from the map data of JATF's Sector planner (data only, with its author's ok, Tommy 8/12).
# The map edge can be farther (empty desert or sea has no objects), never nearer.
OBJECTS = {
    "pg": (-380, 800, -900, 620), "caucaso": (-400, 260, -380, 940), "siria": (-340, 320, -420, 460),
    "marianne": (-40, 520, -20, 140), "nevada": (-600, -100, -380, 240), "falkland": (-340, 400, -1100, 100),
    "normandia": (-140, 240, -200, 220), "afghanistan": (-500, 540, -540, 760), "iraq": (-440, 500, -420, 600),
    "germania": (-600, 180, -1040, -320), "kola": (-340, 360, -500, 720),
}
CELL_SLACK = 5000    # a cell edge only up to this far past the edge we have: the cell rounding, not map
MARGIN = 150000      # drawing around the DCS map, metres
RES = 500            # relief image, metres per pixel

# --- Transverse Mercator (WGS84), the same as lib/dcs-maps.ts ---
A, F = 6378137.0, 1 / 298.257223563
E2 = F * (2 - F); EP2 = E2 / (1 - E2); K0 = 0.9996; e4 = E2 * E2; e6 = e4 * E2

def to_dcs(tm, lat, lon):
    cm, fe, fn = tm
    p, l = np.radians(lat), np.radians(lon); l0 = math.radians(cm)
    N = A / np.sqrt(1 - E2 * np.sin(p) ** 2); T = np.tan(p) ** 2; C = EP2 * np.cos(p) ** 2; Aa = np.cos(p) * (l - l0)
    M = A * ((1 - E2 / 4 - 3 * e4 / 64 - 5 * e6 / 256) * p - (3 * E2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024) * np.sin(2 * p)
             + (15 * e4 / 256 + 45 * e6 / 1024) * np.sin(4 * p) - (35 * e6 / 3072) * np.sin(6 * p))
    y = K0 * N * (Aa + (1 - T + C) * Aa ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * EP2) * Aa ** 5 / 120) + fe
    x = K0 * (M + N * np.tan(p) * (Aa * Aa / 2 + (5 - T + 9 * C + 4 * C * C) * Aa ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * EP2) * Aa ** 6 / 720)) + fn
    return x, y

def from_dcs(tm, x, y):
    cm, fe, fn = tm
    l0 = math.radians(cm); M = (x - fn) / K0; mu = M / (A * (1 - E2 / 4 - 3 * e4 / 64 - 5 * e6 / 256)); e1 = (1 - math.sqrt(1 - E2)) / (1 + math.sqrt(1 - E2))
    p1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * np.sin(2 * mu) + (21 * e1 * e1 / 16 - 55 * e1 ** 4 / 32) * np.sin(4 * mu) + (151 * e1 ** 3 / 96) * np.sin(6 * mu) + (1097 * e1 ** 4 / 512) * np.sin(8 * mu)
    N1 = A / np.sqrt(1 - E2 * np.sin(p1) ** 2); T1 = np.tan(p1) ** 2; C1 = EP2 * np.cos(p1) ** 2; R1 = A * (1 - E2) / (1 - E2 * np.sin(p1) ** 2) ** 1.5; D = (y - fe) / (N1 * K0)
    lat = p1 - (N1 * np.tan(p1) / R1) * (D * D / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * EP2) * D ** 4 / 24 + (61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * EP2 - 3 * C1 * C1) * D ** 6 / 720)
    lon = l0 + (D - (1 + 2 * T1 + C1) * D ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * EP2 + 24 * T1 * T1) * D ** 5 / 120) / np.cos(p1)
    return np.degrees(lat), np.degrees(lon)

# --- pydcs: airports (name, DCS x/y, runway headings) and, where Olympus has none, the map bounds ---
def pydcs_airports(d, t):
    src = open(os.path.join(d, "pydcs/dcs/terrain", t, "airports.py")).read()
    out = []
    for cls in re.split(r"\nclass ", src)[1:]:
        n = re.search(r'\n\s+name = "([^"]+)"', cls); p = re.search(r"super\(\).__init__\(mapping.Point\(([-\d.e]+), ([-\d.e]+)", cls)
        if not n or not p: continue
        rws = [(int(h1), int(h2)) for h1, h2 in re.findall(r"main=RunwayApproach\(name='[^']*', heading=(\d+).*?opposite=RunwayApproach\(name='[^']*', heading=(\d+)", cls)]
        tac = re.search(r'\n\s+tacan = "([^"]+)"', cls)
        out.append(dict(name=n.group(1), x=float(p.group(1)), y=float(p.group(2)), rw=rws, tacan=tac.group(1) if tac else None))
    return out

def pydcs_bounds(d, t):
    src = open(os.path.join(d, "pydcs/dcs/terrain", t, f"{t}.py")).read()
    m = re.search(r"Rectangle\(([^,]+),([^,]+),([^,]+),([^,)]+)", src)
    v = [eval(x.replace(" ", "")) for x in m.groups()]   # top (x max), left (y min), bottom (x min), right (y max)
    return dict(s=v[2], n=v[0], w=v[1], e=v[3])

def olympus(d, name):
    if not name: return {}
    p = os.path.join(d, "oly/frontend/server/databases/airbases", name + ".json")
    return json.load(open(p))["airfields"] if os.path.exists(p) else {}

def game_airfields(c):
    """The game's own airfield list where pydcs has none (Iraq): scripts/maps/data/<file>."""
    if not c.get("game"): return []
    out = []
    for a in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", c["game"]))):
        x, y = to_dcs(c["tm"], *a["pos"])
        out.append(dict(name=a["name"], x=float(x), y=float(y), rw=[], runways=a["runways"]))
    return out

def bounds_of(tid, c, d):
    """The DCS map edge: Olympus corners (or an explicit edge), widened where the game's own airfields
    fall outside them (its rounded corners cut part of Normandy 2 and Afghanistan) and to the cells where
    the game has objects. The Channel has no corners anywhere: its airfields plus 60 km. Worth checking
    against F10 in the game."""
    aps = (pydcs_airports(d, c["pydcs"]) if c["pydcs"] else []) or game_airfields(c)
    if c.get("bounds"): B = dict(c["bounds"]); m = 0
    elif not c["corners"]:
        m = 30000 if tid in OBJECTS else 60000
        B = dict(s=round(min(a["x"] for a in aps) - m), n=round(max(a["x"] for a in aps) + m), w=round(min(a["y"] for a in aps) - m), e=round(max(a["y"] for a in aps) + m))
    else:
        (la1, lo1), (la2, lo2) = c["corners"]
        xs, ys = zip(*[to_dcs(c["tm"], la, lo) for la, lo in ((la1, lo1), (la2, lo2))])
        B = dict(s=round(min(xs)), n=round(max(xs)), w=round(min(ys)), e=round(max(ys))); m = 30000
    for a in aps if m else []:
        B = dict(s=min(B["s"], round(a["x"] - m)), n=max(B["n"], round(a["x"] + m)), w=min(B["w"], round(a["y"] - m)), e=max(B["e"], round(a["y"] + m)))
    if tid in OBJECTS:
        o = dict(zip("snwe", (v * 1000 for v in OBJECTS[tid])))
        if B["s"] - o["s"] > CELL_SLACK: B["s"] = o["s"]
        if o["n"] - B["n"] > CELL_SLACK: B["n"] = o["n"]
        if B["w"] - o["w"] > CELL_SLACK: B["w"] = o["w"]
        if o["e"] - B["e"] > CELL_SLACK: B["e"] = o["e"]
    return B

# --- coast and borders ---
def geo(c, B, d):
    tm = c["tm"]
    corners = [(B["s"] - MARGIN, B["w"] - MARGIN), (B["s"] - MARGIN, B["e"] + MARGIN), (B["n"] + MARGIN, B["w"] - MARGIN), (B["n"] + MARGIN, B["e"] + MARGIN)]
    xs = np.linspace(B["s"] - MARGIN, B["n"] + MARGIN, 30); ys = np.linspace(B["w"] - MARGIN, B["e"] + MARGIN, 30)
    edge = [(x, ys[0]) for x in xs] + [(x, ys[-1]) for x in xs] + [(xs[0], y) for y in ys] + [(xs[-1], y) for y in ys]
    lat, lon = from_dcs(tm, np.array([e[0] for e in edge]), np.array([e[1] for e in edge]))
    ll_box = box(lon.min() - 0.5, lat.min() - 0.5, lon.max() + 0.5, lat.max() + 0.5)
    frame = box(B["w"] - MARGIN, B["s"] - MARGIN, B["e"] + MARGIN, B["n"] + MARGIN)   # in (y east, x north)

    def load(f):
        out = []
        for ft in json.load(open(os.path.join(d, "ne", f + ".geojson")))["features"]:
            g = shape(ft["geometry"])
            if not g.intersects(ll_box): continue
            g = g.intersection(ll_box)
            if g.is_empty: continue
            g = transform(lambda lo, la, z=None: (to_dcs(tm, np.asarray(la), np.asarray(lo))[1], to_dcs(tm, np.asarray(la), np.asarray(lo))[0]), g)
            g = shapely.make_valid(g).intersection(frame).simplify(150)
            if not g.is_empty: out.append(g)
        return out

    def ring(coords):
        pts, last = [], None
        for y, x in coords:
            p = f"{round(y / 100)},{round(-x / 100)}"
            if p != last: pts.append(p); last = p
        return " ".join(pts)

    land = []
    for g in load("ne_10m_land") + load("ne_10m_minor_islands"):
        for pg in (g.geoms if hasattr(g, "geoms") else [g]):
            if not isinstance(pg, Polygon) or pg.area < 150 * 150 * 4: continue
            for r in [pg.exterior, *pg.interiors]:
                s = ring(r.coords)
                if s.count(" ") >= 3: land.append(s)
    bd = []
    for g in load("ne_10m_admin_0_boundary_lines_land"):
        for ln in (g.geoms if hasattr(g, "geoms") else [g]):
            if isinstance(ln, LineString):
                s = ring(ln.coords)
                if " " in s: bd.append(s)
    lakes = []
    for g in load("ne_10m_lakes"):
        for pg in (g.geoms if hasattr(g, "geoms") else [g]):
            if isinstance(pg, Polygon) and pg.area > 2e7:
                s = ring(pg.exterior.coords)
                if s.count(" ") >= 3: lakes.append(s)
    return ";".join(land), ";".join(bd), ";".join(lakes)

# --- airfields: real runway ends from OurAirports, else drawn from the DCS heading and length ---
def runways(d):
    by = {}
    for r in csv.DictReader(open(os.path.join(d, "runways.csv"), encoding="utf8")):
        if r["closed"] == "1" or not all(r[k] for k in ("le_latitude_deg", "le_longitude_deg", "he_latitude_deg", "he_longitude_deg")): continue
        by.setdefault(r["airport_ident"], []).append([round(float(r["le_latitude_deg"]), 4), round(float(r["le_longitude_deg"]), 4), round(float(r["he_latitude_deg"]), 4), round(float(r["he_longitude_deg"]), 4), int(r["length_ft"] or 0), int(r["width_ft"] or 0)])
    return by

def airfields(c, d, B, rwdb):
    tm, aps = c["tm"], (pydcs_airports(d, c["pydcs"]) if c["pydcs"] else [])
    oly = olympus(d, c["oly"]); out, ap = {}, []
    game = game_airfields(c)
    if game:   # Iraq: the game's airfields and runways; ICAO from the nearest real airport, if within 4 km
        real = [(a["ident"], *to_dcs(tm, float(a["latitude_deg"]), float(a["longitude_deg"]))) for a in csv.DictReader(open(os.path.join(d, "airports.csv"), encoding="utf8"))
                if a["type"] in ("large_airport", "medium_airport", "small_airport") and re.fullmatch(r"[A-Z]{4}", a["ident"])]
        for a in game:
            near = min(real, key=lambda r: math.hypot(r[1] - a["x"], r[2] - a["y"]), default=None)
            icao = near[0] if near and math.hypot(near[1] - a["x"], near[2] - a["y"]) < 4000 else ""
            rw = [[*r["ends"][0], *r["ends"][1], round(r["m"][0] / 0.3048), round(r["m"][1] / 0.3048)] for r in a["runways"]]
            out[a["name"]] = dict(icao=icao, rw=rw); ap.append([a["name"], round(a["x"]), round(a["y"])])
        return out, ap
    for a in aps:
        o = oly.get(a["name"], {}); icao = (a.get("icao") or o.get("ICAO") or "").strip()
        rw = rwdb.get(icao, []) if re.fullmatch(r"[A-Z]{4}", icao or "") else []
        if rw:   # keep only runways near the DCS airfield (OurAirports can hold old or far ones)
            near = [r for r in rw if math.hypot(*(np.array(to_dcs(tm, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2)) - (a["x"], a["y"]))) < 6000]
            rw = near
        if not rw and a["rw"]:
            lens = [int(r.get("length") or 0) for r in o.get("runways", [])]
            for i, (h1, _h2) in enumerate(a["rw"]):
                L = (lens[i] if i < len(lens) and lens[i] else 8000) * 0.3048; t = math.radians(h1)
                dx, dy = math.cos(t) * L / 2, math.sin(t) * L / 2
                la1, lo1 = from_dcs(tm, a["x"] - dx, a["y"] - dy); la2, lo2 = from_dcs(tm, a["x"] + dx, a["y"] + dy)
                rw.append([round(float(la1), 4), round(float(lo1), 4), round(float(la2), 4), round(float(lo2), 4), round(L / 0.3048), 0])
        if not rw: continue   # helipads (hospitals, FARPs of the map): not airfields on this map
        out[a["name"]] = dict(icao=icao if icao and not icao.startswith("-") else "", rw=rw)
        ap.append([a["name"], round(a["x"]), round(a["y"])])
    return out, ap

# --- relief image: Terrarium tiles, the same shading as the live relief ---
def tile(d, z, x, y):
    p = os.path.join(d, "dem", str(z), str(x), f"{y}.png")
    if not os.path.exists(p):
        os.makedirs(os.path.dirname(p), exist_ok=True)
        try:
            with urllib.request.urlopen(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png", timeout=60) as r: open(p, "wb").write(r.read())
        except Exception:
            return None
    a = np.asarray(Image.open(p).convert("RGB"), dtype=np.float32)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768

def relief(tid, c, B, d, land="", lakes=""):
    tm = c["tm"]; x0, y1 = B["w"] - MARGIN, B["n"] + MARGIN
    W, H = round((B["e"] - B["w"] + 2 * MARGIN) / RES), round((B["n"] - B["s"] + 2 * MARGIN) / RES)
    Y, X = np.meshgrid(x0 + (np.arange(W) + 0.5) * RES, y1 - (np.arange(H) + 0.5) * RES)   # Y east, X north
    lat, lon = from_dcs(tm, X, Y)
    latc = float(np.clip(lat, -85, 85).mean())
    z = max(5, min(10, math.ceil(math.log2(156543.03 * math.cos(math.radians(latc)) / RES))))
    n = 2 ** z * 256
    fx = (lon + 180) / 360 * n; r = np.radians(np.clip(lat, -85, 85)); fy = (1 - np.log(np.tan(r) + 1 / np.cos(r)) / math.pi) / 2 * n
    fx = np.mod(fx, n)
    tx0, tx1, ty0, ty1 = int(fx.min() // 256), int(fx.max() // 256), int(fy.min() // 256), int(fy.max() // 256)
    keys = [(tx, ty) for ty in range(ty0, ty1 + 1) for tx in range(tx0, tx1 + 1)]
    with ThreadPoolExecutor(16) as ex: tiles = dict(zip(keys, ex.map(lambda k: tile(d, z, k[0], k[1]), keys)))
    mosaic = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256), np.float32)
    for (tx, ty), t in tiles.items():
        if t is not None: mosaic[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = t
    gx, gy = fx - tx0 * 256 - 0.5, fy - ty0 * 256 - 0.5
    ix, iy = np.clip(np.floor(gx).astype(int), 0, mosaic.shape[1] - 2), np.clip(np.floor(gy).astype(int), 0, mosaic.shape[0] - 2)
    ax, ay = np.clip(gx - ix, 0, 1), np.clip(gy - iy, 0, 1)
    E = (mosaic[iy, ix] * (1 - ax) + mosaic[iy, ix + 1] * ax) * (1 - ay) + (mosaic[iy + 1, ix] * (1 - ax) + mosaic[iy + 1, ix + 1] * ax) * ay
    mpp = RES; R = math.pi / 180
    alt, az = 40 * R, 315 * R; sa, ca = math.sin(alt), math.cos(alt); exg = max(1.1, min(2.4, mpp / 45)); L4 = math.log1p(4000)
    gxe = (np.roll(E, -1, 1) - np.roll(E, 1, 1)) / (2 * mpp); gye = (np.roll(E, 1, 0) - np.roll(E, -1, 0)) / (2 * mpp)
    sl = np.arctan(exg * np.hypot(gxe, gye)); asp = np.arctan2(-gxe, gye)
    hs = np.clip(sa * np.cos(sl) + ca * np.sin(sl) * np.cos(az - asp), 0, 1)
    hh = np.minimum(1, np.log1p(np.maximum(E, 0)) / L4); f = 1 + (hs - sa) * 1.5
    rgb = np.stack([(37 + 25 * hh) * f, (39 + 26 * hh) * f, (44 + 28 * hh) * f], -1)
    t = np.minimum(1, -np.minimum(E, 0) / 120)[..., None]
    sea = np.concatenate([19 - 5 * t, 36 - 9 * t, 58 - 13 * t], -1)
    # Land below sea level (Dutch polders, the Dead Sea shore) stays land: Natural Earth says where land is.
    from PIL import ImageDraw
    def raster(rings):   # map units (100 m): x east, y = -north; holes by even-odd
        m = np.zeros((H, W), bool)
        for r in (r for r in rings.split(";") if r):
            pts = [((u * 100 - x0) / RES, (v * 100 + y1) / RES) for u, v in (tuple(map(float, p.split(","))) for p in r.split(" "))]
            c0, c1 = max(0, int(min(p[0] for p in pts))), min(W, int(max(p[0] for p in pts)) + 2)
            r0, r1 = max(0, int(min(p[1] for p in pts))), min(H, int(max(p[1] for p in pts)) + 2)
            if c1 <= c0 or r1 <= r0: continue
            one = Image.new("1", (c1 - c0, r1 - r0), 0); ImageDraw.Draw(one).polygon([(x - c0, y - r0) for x, y in pts], fill=1)
            m[r0:r1, c0:c1] ^= np.asarray(one, bool)
        return m
    m, lk = raster(land), raster(lakes)
    sea_px = ((E <= 0.5) & ~m) | lk   # big lakes (Caspian, Dead Sea, Tahoe…) are water at any height
    img = np.where(sea_px[..., None], sea, rgb)
    os.makedirs(os.path.join(ROOT, "public/maps", tid), exist_ok=True)
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(os.path.join(ROOT, "public/maps", tid, "rilievo.webp"), quality=78, method=6)
    lo = dict(x=x0, y=y1, w=W * RES, h=H * RES)
    return lo, dict(lon=[math.floor(float(lon.min())) - 1, math.ceil(float(lon.max())) + 1], lat=[math.floor(float(lat.min())) - 1, math.ceil(float(lat.max())) + 1])

def build(tid, d, rwdb, with_relief=True):
    c = THEATRES[tid]; B = bounds_of(tid, c, d)
    out = os.path.join(ROOT, "public/maps", tid); os.makedirs(out, exist_ok=True)
    land, bd, lakes = geo(c, B, d)
    af, ap = airfields(c, d, B, rwdb)
    json.dump(dict(land=land, bd=bd, ap=ap, B=B), open(os.path.join(out, "geo.json"), "w"), separators=(",", ":"))
    json.dump(af, open(os.path.join(out, "airfields.json"), "w"), separators=(",", ":"), ensure_ascii=False)
    lo, dem = relief(tid, c, B, d, land, lakes) if with_relief else (None, None)
    entry = dict(id=tid, names=c["names"], tm=dict(cm=c["tm"][0], fe=c["tm"][1], fn=c["tm"][2]), bounds=B, relief=dict(lo=lo, hi=None), dem=dem)
    print(json.dumps(entry, ensure_ascii=False))
    print(f"  {tid}: {len(ap)} airfields ({sum(1 for v in af.values() if v['rw'])} with runways), land {len(land) // 1024} KB", file=sys.stderr)

if __name__ == "__main__":
    args = sys.argv[1:]; d = args[args.index("--data") + 1]; ids = [a for a in args if a in THEATRES or a == "all"]
    rwdb = runways(d)
    for tid in (list(THEATRES) if ids == ["all"] else ids): build(tid, d, rwdb, "--no-relief" not in args)
