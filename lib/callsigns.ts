// Callsign lists from the JATF Operations Manual (JATF-OM-R04, AP.3 Extra callsigns list).
// Real-world unit callsigns grouped by aircraft (UH-1 from AP.3.3.3).
export type CallsignList = { key: string; label: string; match?: RegExp; names: string[] };
export const CALLSIGN_LISTS: CallsignList[] = [
  { key: "A-10C", label: "A-10C", match: /A-10/, names: ["Alamo", "Ammo", "Anchor", "Angry", "Antar", "Ape", "Apex", "Arby", "Archer", "Arctic", "Astro", "Atlas", "Attila", "Attack", "Axeman", "Baja", "Bam Bam", "Banzai", "Barney", "Bart", "Basher", "Bastard", "Batman", "Battle", "Beachball", "Beamer", "Beast", "Bebop", "Beetle", "Bender", "Bison", "Blade", "Boar", "Boiler", "Bonzai", "Borg", "Boss", "Bozz", "Bronco", "Bubba", "Buck", "Bulldog", "Bullet", "Bush", "Buster", "Cagey", "Cajun", "Canine", "Cannon", "Canuck", "Carbon", "Casino", "Cats", "Catman", "Caveman", "Chaos", "Chappy", "Chevy", "Chicken", "Chisel", "Chocks", "Chuck", "Cipher", "Classic", "Claw", "Cobalt", "Colt", "Crack", "Cracker", "Craft", "Crank", "Crunch", "Crusty", "Cub", "Cuda", "Cujo", "Cutty", "Cyborg", "Dagger", "Damon", "Dart", "Death", "Deep", "Defender", "Demon", "Deuce", "Dewey", "Diamond", "Dirty", "Ditto", "Dome", "Dozer", "Draco", "Dragon", "Dread", "Dude", "Duster", "Dutch", "Evil", "Falcon", "Felon", "Fluff", "Freebie", "Fresca", "Frosty", "Gadget", "Gator", "Geyser", "Gideon", "Gobber", "Goblin", "Gonzo", "Goof", "Gopher", "Gordo", "Gremlin", "Growl", "Guns", "Gunman", "Gypsy", "Halo", "Hammer", "Happy", "Hawg", "Heat", "Hog", "Huge", "Hunter", "Husky", "Hydro", "Iceman", "Indy", "Insane", "Jackal", "Jam", "Jersey", "Joker", "Jug", "Kahuna", "Kill", "Killer", "Kirby", "Knight", "Krypton", "Lake", "Liberty", "Lindy", "Link", "Lobo", "Lotto", "Mace", "Maddog", "Maniac", "Mamba", "Maul", "Misty", "Mohawk", "Mojo", "Moses", "Musket", "Nail", "Nano", "Nasty", "Ninja", "Nitro", "Nomad", "Notch", "Oak", "Ohio", "Olds", "Omni", "Oriole", "Outlaw", "Outgun", "Pablo", "Packer", "Panther", "Punch", "Phaser", "Pig", "Pinto", "Pit", "Pitbull", "Poker", "Pops", "Pork", "Possum", "Psycho", "Pursuit", "Pusher", "Python", "Quick", "Racer", "Rags", "Rain", "Ralph", "Rambo", "Rascal", "Rattler", "Raven", "Raymond", "Razor", "Real", "Repo", "Rhino", "Rifle", "Rio", "Ripsaw", "Rocky", "Roman", "Rookie", "Roscoe", "Royal", "Ruckus", "Rustic", "Rusty", "Saga", "Salt", "Sandy", "Saucer", "Sausage", "Scar", "Scatter", "Shark", "Shifty", "Shiner", "Shocker", "Shogun", "Sick", "Skid", "Skull", "Skunk", "Slam", "Slayer", "Slick", "Snake", "Sniper", "Snoopy", "Sparta", "Speedy", "Spooky", "Sport", "Star", "Steel", "Stick", "Stitch", "Stormy", "Stoner", "Stuka", "Super", "Swat", "Swine", "Taco", "Tango", "Tank", "Tbone", "Thud", "Thunder", "Tige", "Tinman", "Torch", "Toro", "Torque", "Troll", "Tron", "Tulsa", "Turbo", "Tusk", "Vader", "Vanguard", "Vega", "Verga", "Viking", "Wardog", "Warrthog", "Weasel", "Widow", "Wink", "Wolf", "Yeti", "Yukon", "Zippo"] },
  { key: "AV-8B", label: "AV-8B Harrier", match: /AV-8/, names: ["Black Sheep", "Castle", "Cat", "Dog", "Dude", "Dusty", "Evil Eye", "Farout", "Jump", "Lucky", "Lusty", "Mailtruck", "Mars", "Nightmare", "Ram", "Shank", "Sheep", "Spade", "Stone", "Stud", "Thrust", "Vegas"] },
  { key: "F-4E", label: "F-4 Phantom", match: /F-4/, names: ["Bass", "Bobby", "Bosox", "Buick", "Bull", "Calgon", "Date", "Detroit", "Gunfighter", "Gunsmoke", "Lover", "Magnet", "Media", "Mongo", "Musket", "Olds", "Packard", "Palm", "Rancho", "Raven", "Rita", "Rodan", "Seafox", "Sparrow", "Stinger", "Stormy", "Tiger", "Trigger", "Troy", "Vega", "Walnut", "Whaler", "Wolf", "Wolverine"] },
  { key: "F-14", label: "F-14 Tomcat", match: /F-14/, names: ["Aardvark", "Black Knight", "Black Lion", "Bullets", "Camelot", "Dakota", "Devil", "Devil Dog", "Eagles", "Fast Eagle", "Gunfighter", "Gunslinger", "Gypsy", "Hellcat", "Hunter", "Lance", "Nickel", "Rage", "Red Flash", "Ripper", "Sundowner", "Superheat", "Tarbox", "Tomcat", "Victory", "Wichita"] },
  { key: "F-15", label: "F-15 Eagle / Strike Eagle", match: /F-15/, names: ["Angry", "Animal", "Argus", "Arrow", "Ash", "Atari", "Attack", "Bacon", "Badger", "Ballad", "Barley", "Baron", "Bat", "Beach", "Beaver", "Billy", "Bison", "Black", "Blitz", "Blue", "Boar", "Bonus", "Bones", "Boot", "Boron", "Brew", "Briney", "Bronk", "Broody", "Bud", "Bull", "Burger", "Burner", "Busch", "Butler", "Buzz", "Ceasar", "Candor", "Cannon", "Carver", "Casino", "Catfish", "Check", "Cheetah", "Chemo", "Chico", "Chief", "Chili", "Chosen", "Chuggs", "Cider", "Claw", "Cobra", "Cock", "Coke", "Cowboy", "Crane", "Crazy", "Crow", "Dagger", "Dallas", "Demo", "Demon", "Devil", "Dirty", "Disco", "Dogs", "Dory", "Dude", "Eagle", "Edge", "Eureka", "Evil", "Fade", "Falcon", "Fangs", "Fat", "Fiber", "Frag", "Freak", "Freight", "Fury", "Gamble", "Gator", "Giant", "Ginger", "Goatee", "Griffin", "Grizzly", "Growl", "Grumpy", "Guinness", "Gun dog", "Gunshot", "Gypsy", "Hammer", "Hatman", "Hawk", "Hitman", "Hoax", "Hood", "Hook", "Hotdog", "Howdy", "Howler", "Husky", "Hyper", "Jackyl", "Java", "Jazz", "Jedi", "Jester", "Judge", "Jugs", "Juice", "Jungle", "Junker", "Killer", "Knife", "Knight", "Kong", "Lancer", "Leaf", "Leopard", "Lethal", "Lime", "Lion", "Lobsta", "Lucky", "Lunar", "Mace", "Mach", "Maddog", "Magic", "Masta", "Meteor", "Miami", "Misty", "Mohawk", "Money", "Monster", "Moon", "Moose", "Moss", "Mother", "Mouse", "Muddy", "Muff", "Nail", "Nasty", "Nitro", "Nomad", "Orca", "Panther", "Phat", "Photon", "Pinball", "Pirate", "Plate", "Plug", "Proton", "Psycho", "Pyro", "Phyton", "Rack", "Rage", "Raider", "Rambo", "Rattler", "Razor", "Reaper", "Rebel", "Red dog", "Reheat", "Resist", "Rhino", "Ringo", "Ripper", "Roach", "Rock", "Rocket", "Rogue", "Rooster", "Rope", "Ruckus", "Rumble", "Sarbe", "Salty", "Sapper", "Savage", "Scam", "Scandal", "Scarf", "Scout", "Siege", "Shane", "Shark", "Shifty", "Shock", "Shogun", "Shotgun", "Simba", "Sinner", "Skate", "Skull", "Slam", "Sleek", "Snake", "Sniff", "Sock", "Sonic", "Sour", "Spear", "Stinger", "Strike", "Surf", "Taco", "Tepee", "Tiger", "Total", "Tricky", "Trojan", "Vampire", "Vegas", "Viper", "Voodoo", "Whiskey", "Wolf", "Yukon", "Zeke", "Zesty", "Zoom"] },
  { key: "F-16C", label: "F-16 Falcon", match: /F-16/, names: ["Acer", "Acme", "Aero", "Airgun", "Akula", "Alta", "Angry", "Animal", "Anvil", "Apex", "Arrow", "Atomic", "Austin", "Avalanche", "Badger", "Band", "Bane", "Banger", "Banshee", "Baron", "Bark", "Beast", "Baver", "Beer", "Bengal", "Bicep", "Bison", "Blackfish", "Blade", "Blower", "Bomber", "Bonzo", "Bong", "Booker", "Brandy", "Brave", "Brick", "Bronco", "Bucky", "Buddha", "Bulldog", "Bullet", "Bully", "Buzz", "Buzzard", "Caesar", "Cajun", "Cannon", "Capitol", "Cash", "Casino", "Castro", "Chain", "Check", "Cherokee", "Chico", "Chili", "Chosen", "City", "Clam", "Claw", "Club", "Coach", "Cobra", "Cold", "Coral", "Corvette", "Cosmic", "Cowboy", "Crack", "Cranky", "Creek", "Cuervo", "Cyborg", "Cyclone", "Dagger", "Dallas", "Deadly", "Decay", "Deck", "Defiant", "Demon", "Detox", "Devil", "Diamond", "Dino", "Disco", "Dixie", "Dog", "Dragon", "Duck", "Dusty", "Eddie", "Evade", "Falcon", "Fangs", "Farmer", "Fiend", "Fist", "Flex", "Flush", "Frag", "Frosty", "Furry", "Gambler", "Gator", "Ghost", "Goal", "Greasy", "Groovy", "Grumpy", "Gunman", "Gunner", "Hades", "Hammer", "Hawkeye", "Heat", "Hel", "Hellcat", "Hook", "Hooter", "Horse", "Hound", "Hummer", "Hunter", "Husky", "Hydra", "Iceman", "Iguana", "Insane", "Ivan", "Jackpot", "Jaguar", "Jaws", "Jedi", "Jester", "Jingle", "Judge", "Junior", "Justice", "Karate", "Kick", "Killer", "King", "Knight", "Laker", "Loco", "Loner", "Lucid", "Lucky", "Mace", "Mad Cat", "Magnum", "Mai Tai", "Malibu", "Mamba", "Maniac", "Mazda", "Meat", "Medusa", "Metal", "Mint", "Misfit", "Mojo", "Moose", "Muddy", "Mustang", "Nacho", "Nickel", "Ninja", "Nitro", "Noble", "Nugget", "Nuke", "Panther", "Peace", "Peak", "Phantom", "Phobia", "Pistol", "Plasma", "Poker", "Polar", "Prowl", "Racer", "Rambo", "Rapid", "Raven", "Razor", "Rebel", "Reef", "Relax", "Ringo", "Rival", "Rock", "Roller", "Roulette", "Royal", "Rude", "Sabre", "Satan", "Scary", "Shaka", "Shark", "Shooter", "Showtime", "Ski", "Skull", "Slash", "Smash", "Sneaky", "Sniper", "Snow", "Snowman", "Sock", "Sombrero", "Sonic", "Spade", "Spank", "Speed", "Spider", "Spitfire", "Spooky", "Spy", "Stash", "Stinger", "Stormy", "Sunny", "Taco", "Tango", "Texas", "Throw", "Thunderbird", "Tiger", "Tommy", "Topcat", "Tribe", "Tron", "Trump", "Tulsa", "Turban", "Unruly", "Vegas", "Venom", "Viper", "Voodoo", "Weasel", "Whiskey", "Wild", "Widow", "Wolf", "Yankee", "Yucon", "Zinger", "Zoom", "Zorro"] },
  { key: "F/A-18C", label: "F/A-18 Hornet", match: /F\/A-18|FA-18/, names: ["Ambush", "Avenger", "Bandwagon", "Banshee", "Bat", "Beef", "Bengal", "Blackjack", "Blade", "Blaster", "Bones", "Bull", "Bullet", "Camelot", "Canyon", "Charger", "Check", "Checkmate", "Cheetah", "Chill", "Chippy", "Claw", "Cloak", "Club", "Cougar", "Cowboy", "Dagger", "Dealer", "Devil", "Diamond", "Diamondback", "Dragon", "Eagle", "Empire", "Evil", "Expert", "Felix", "Feud", "Fist", "Gypsy", "Hobo", "Inferno", "Ironman", "Joker", "Kaiser", "Lion", "Lynx", "Mace", "Mako", "Misty", "Mohawk", "Moon", "Nickel", "Nighthawk", "Nightmare", "Odin", "Omar", "Party", "Phoenix", "Pride", "Punisher", "Rage", "Ragin", "Ram", "Renegade", "Rhino", "Ripper", "River", "Sandman", "Savage", "Scorpion", "Seahawk", "Shocker", "Shooter", "Showtime", "Smoke", "Snake", "Snoopy", "Stalker", "Stinger", "Storm", "Sweep", "Switch", "Sword", "Talon", "Tango", "Thor", "Thunder", "Timber", "Tricker", "Trojan", "Ugly", "Vader", "Vandy", "Victory", "Viking", "Voodoo", "Vulture", "Wagon", "War Ace", "War Party", "Warhawk", "Wildcat", "Winder", "Winter", "Wrestle", "Zapper"] },
  { key: "M-2000C", label: "Mirage 2000C", match: /M-2000|Mirage 2000/, names: ["Coca", "Commis", "Conde", "Corix", "Coton", "Kimono", "Lascar", "Maraud", "Mastiff", "Quina", "Ramex", "Rasoir", "Rayak", "Requin", "Rogues", "Roxanne", "Pelican", "Bengale", "Cotam"] },
  { key: "RU", label: "Aerei russi/sovietici", match: /MiG|Su-|Mi-|Ka-|Yak/, names: ["Abrikos", "Akula", "Akustik", "Al'batros", "Ataman", "Avrora", "Bankir", "Batareya", "Blondinka", "Brigadir", "Chayka", "Chernichka", "Davlenie", "Dialog", "Dorozhniy", "Dozhdevik", "Dozor", "Drakon", "Drotik", "Fial'ka", "Forel", "Gazelle", "Geolog", "Glazomer", "Gordiy", "Gornostay", "Granit", "Karavan", "Katolic", "Kazachok", "Kedr", "Khutorok", "Klen", "Kondor", "Korsar", "Korshun", "Kozerog", "Kristalik", "Kvartet", "Lekar", "Lepestok", "Lesnaya", "Magistr", "Magnoliya", "Medved", "Medyanka", "Myatnaya", "Nabeg", "Namestnik", "Nozhnitziy", "Ognenniy", "Olen'ya", "Orechnik", "Pavlin", "Plavnik", "Polotnoy", "Priliv", "Primitiv", "Probilka", "Rechnoy", "Rezinoviy", "Rubin", "Saksofon", "Saturn", "Seriozhka", "Shpora", "Skalpel", "Solnechniy", "Sympatiya", "Tabasko", "Tikhiy", "Topol", "Troyka", "Umelniy", "Unikal'niy", "Vetka", "Volnorez", "Volokho", "Vostochniy", "Yastreb", "Zakuska"] },
  { key: "IT", label: "Aerei italiani", names: ["Alce", "Anice", "Argo", "Astro", "Bitta", "Bosca", "Boxer", "Brandy", "Bruno", "Cirro", "Daga", "Dardo", "Drago", "Ducati", "Ermes", "Falco", "Ferrari", "Freccia", "Gancio", "Gasol", "Ghibli", "Gladio", "Granny", "Grappa", "Guizzo", "Iena", "Katana", "King", "Lampo", "Latta", "Leone", "Lilla", "Lince", "Lira", "Lord", "Luce", "Luna", "Lupo", "Marte", "Mazza", "Mojo", "Monte", "Nemo", "Nibbio", "Nube", "Palma", "Pante", "Pavone", "Perseo", "Picca", "Pony", "Prato", "Prora", "Rame", "Rocket", "Rosa", "Saetta", "Samba", "Sfinge", "Sile", "Sirio", "Spada", "Strale", "Strega", "Tango", "Tigre", "Vega", "Veltro", "Vento", "Verro", "Vespa", "Viola"] },
  { key: "RAF", label: "Royal Air Force", names: ["Adept", "Afghan", "Alien", "Amber", "Archer", "Armyair", "Ascot", "Aspirin", "Aston", "Axis", "Aztec", "Bacardi", "Badger", "Baron", "Batman", "Baton", "Bayonet", "Blacksheep", "Blade", "Blazer", "Bobcat", "Borat", "Broadway", "Bulkhead", "Cannon", "Cavern", "Carbon", "Charcoal", "Chieftain", "Claret", "Cobra", "Condor", "Coyote", "Crusader", "Cutthroat", "Dockit", "Dulux", "Everest", "Export", "Fang", "Firecrest", "Forage", "Gambit", "Gamecock", "Ghost", "Giant", "Gibson", "Gromit", "Harpoon", "Heritage", "Hurricane", "Horseman", "Jackal", "Javelin", "Kestrel", "Klingon", "Knight", "Lancer", "Lizard", "Machete", "Mantis", "Marham", "Mast", "Mentor", "Midas", "Monkey", "Moss", "Native", "Neon", "Ninka", "Pagan", "Phoenix", "Pirate", "Psycho", "Ranger", "Reptile", "Rocket", "Rockstar", "Saturn", "Savage", "Saxon", "Scimitar", "Scorpion", "Scorcher", "Serpent", "Snake", "Spartan", "Stella", "Striker", "Talent", "Tarargon", "Tarnish", "Tempest", "Thunper", "Tirpitz", "Titan", "Torch", "Torpex", "Tribal", "Trojan", "Typhoon", "Vandal", "Vegas", "Vermin", "Volatile", "Voodoo", "Vulcan", "Vortex", "Warlord", "Wolf", "Zenith"] },
  { key: "GAF", label: "Luftwaffe", names: ["Aces", "Anvil", "Apex", "Arctos", "Argonaut", "Armor", "Attack", "Audi", "Axeman", "Baron", "Beast", "Blade", "Bomber", "Bones", "Bronco", "Bull", "Burner", "Cobra", "Cougar", "Creep", "Dagger", "Dark", "Dixi", "Dogma", "Dragon", "Eagle", "Edge", "Eifel", "Falcon", "Filter", "Flash", "Judge", "Laser", "Lion", "Metal", "Monster", "Nitro", "Nugget", "Opel", "Orca", "Pack", "Panther", "Pinto", "Pirat", "Poison", "Porsche", "Puma", "Rage", "Raptor", "Raven", "Razor", "Retro", "Rhino", "Sabre", "Scare", "Seal", "Shadow", "Shark", "Shock", "Slayer", "Smash", "Smoke", "Snake", "Sniper", "Sonic", "Spark", "Spear", "Spider", "Spook", "Stone", "Thor", "Thunder", "Tiger", "Topcat", "Toro", "Turbo", "Vader", "Viking", "Virus", "Yogibear", "Zapata"] },
  { key: "AH-64D", label: "AH-64 Apache", match: /AH-64/, names: ["Apache", "Avenger", "Award", "Demon", "Hangman", "Longbow", "Hunt", "Marauder", "Mayhem", "Outcast", "Zeus"] },
  { key: "CH-47F", label: "CH-47 Chinook", match: /CH-47/, names: ["Airwolf", "Antler", "Denim", "Hooker", "Hurricane", "Kong", "Mustang", "Nomad"] },
  { key: "UH-1H", label: "UH-1 Huey", match: /UH-1/, names: ["Angel", "Atlas", "Blade", "Husky", "Save", "Scarface", "Shady", "Sport", "Stinger"] },
];

/** Lists suggested for an aircraft first (its own list), then the rest. */
export function listsFor(aircraft: string): CallsignList[] {
  const own = CALLSIGN_LISTS.filter((l) => l.match?.test(aircraft));
  return [...own, ...CALLSIGN_LISTS.filter((l) => !own.includes(l))];
}

/** Random callsign for an aircraft, avoiding the ones already used in the event. */
export function randomCallsign(aircraft: string, used: string[], rnd = Math.random): string {
  const own = CALLSIGN_LISTS.filter((l) => l.match?.test(aircraft));
  const pool = (own.length ? own : CALLSIGN_LISTS.filter((l) => l.key === "IT")).flatMap((l) => l.names).filter((n) => !used.includes(n));
  return pool[Math.floor(rnd() * pool.length)] ?? "Flight";
}

// ---- Lists for the event wizard's callsign menu (Tommy 6/12/2026) ----
// Tabs in this order: DCS defaults for the aircraft → 527th → suggested for the
// aircraft (527th GENERAL list + the OM list) → all the others.

/** DCS's own flight callsigns, by aircraft (the ones the mission editor offers). */
const DCS_WEST = ["Enfield", "Springfield", "Uzi", "Colt", "Dodge", "Ford", "Chevy", "Pontiac"];
export const DCS_DEFAULTS: { match: RegExp; names: string[] }[] = [
  { match: /F-16/, names: [...DCS_WEST, "Viper", "Venom", "Lobo", "Cowboy", "Python", "Rattler", "Panther", "Wolf", "Weasel", "Wild", "Ninja", "Jedi"] },
  { match: /F\/A-18|FA-18|EA-18/, names: [...DCS_WEST, "Hornet", "Squid", "Ragin", "Roman", "Sting", "Jury", "Joker", "Ram", "Hawk", "Devil", "Check", "Snake"] },
  { match: /A-10/, names: [...DCS_WEST, "Hawg", "Boar", "Pig", "Tusk"] },
  { match: /F-15E/, names: [...DCS_WEST, "Dude", "Thud", "Gunny", "Trek", "Sniper", "Sled", "Best", "Jazz", "Rage", "Tahoe"] },
  { match: /./, names: DCS_WEST },
];
export const dcsDefaults = (aircraft: string) => (DCS_DEFAULTS.find((d) => d.match.test(aircraft)) ?? DCS_DEFAULTS[DCS_DEFAULTS.length - 1]).names;

/** The squadron's own callsigns (closed list, 6/12/2026). */
export const SQUAD_527 = ["Shark", "Mako", "Bear", "Vader", "Medved", "Akula", "Grizzly", "Razgriz", "Mobius", "Galm", "Strider", "Garuda", "Noble", "Pelican", "Arbiter", "Rogue"];

/** 527th "GENERAL" lists: suggested callsigns by aircraft. */
export const GENERAL_527: CallsignList[] = [
  { key: "G-F18", label: "527th · F/A-18", match: /F\/A-18|FA-18/, names: ["Beef", "Blackjack", "Convict", "Lion", "Mysty", "Snoopy", "Thunder", "Wasp", "Felix", "Raider", "Rhino", "Sandman", "Shaka", "Spider", "Wildcat", "Dealer", "Dagger", "Gypsy", "Outlaw", "Vampire", "Viking", "Voodoo"] },
  { key: "G-F16", label: "527th · F-16", match: /F-16/, names: ["Angry", "Arrow", "Avalanche", "Banger", "Bengal", "Brave", "Buddha", "Bullet", "Caesar", "Cyborg", "Flash", "Foxy", "Goofy", "Iceman", "Lobo", "Mace", "Maple", "Meat", "Nacho", "Nitro", "Panther", "Peach", "Rambo", "Rebel", "Rocky", "Saber", "Stormy", "Taco", "Texas", "Tommy", "Vegas", "Whiskey", "Anvil", "Apex", "Badger", "Banshee", "Chili", "Coral", "Dagger", "Frosty", "Gator", "Hunter", "Husky", "Jaguar", "Jedi", "Lucky", "Maniac", "Metal", "Nickel", "Poker", "Racer", "Satan", "Skull", "Snake", "Tiger", "Venom", "Weasel", "Wolf"] },
  { key: "G-A10", label: "527th · A-10", match: /A-10/, names: ["Pitbull", "Roman", "Steel", "Torch", "Tusk", "Attila", "Beast", "Bison", "Boiler", "Bulldog", "Cannon", "Caveman", "Demon", "Dozer", "Gordo", "Gunman", "Hammer", "Hawg", "Heat", "Jackal", "Killer", "Packer", "Pig", "Razor", "Sausage", "Skunk", "Sniper", "Spartan", "Stuka", "Swine", "Tank", "Toro", "Wolf"] },
  { key: "G-AV8", label: "527th · AV-8B", match: /AV-8/, names: ["Blacksheep", "Cat", "Dusty", "Lusty", "Ram", "Sheep", "Stone"] },
  { key: "G-RU", label: "527th · Russi", match: /MiG|Su-|Mi-|Ka-|Yak/, names: ["Drakon", "Burav", "Granit", "Beluga", "Kondor", "Korsar", "Pavlin", "Rubin", "Tabasko", "Medved", "Akula"] },
];

/** Callsigns of allied groups: offered only when that group can join the event (its Discord role is among the participants). */
const ALLIES_ROLE = "978796436630159360";
export const ALLIED: (CallsignList & { role: string })[] = [
  { key: "FD", label: "[FD] Flying Donkeys", role: "1067424482890891344", names: ["Eretic", "Donkey"] },
  { key: "PHX", label: "10° Stormo Phoenix", role: "1245443080304463935", names: ["Phoenix"] },
  { key: "DR", label: "[DR]", role: ALLIES_ROLE, names: ["Reaper", "Raven"] },
  { key: "BK", label: "BK", role: ALLIES_ROLE, names: ["Stormy", "Raptor", "Spirit", "Knight"] },
  { key: "BSG", label: "BSG / 20th", role: ALLIES_ROLE, names: ["Python"] },
  { key: "6SV", label: "6SV", role: ALLIES_ROLE, names: ["Freccia", "Arrow", "Basher"] },
  { key: "104WW", label: "104WW", role: ALLIES_ROLE, names: ["Wyvern", "Dragon"] },
  { key: "LINCI", label: "LINCI", role: ALLIES_ROLE, names: ["Lynx"] },
  { key: "VF-116", label: "VF-116", role: ALLIES_ROLE, names: ["Nightmare", "Joker"] },
  { key: "4SV", label: "4SV", role: ALLIES_ROLE, names: ["Dardo", "Picca", "Falco", "Tigre", "Strale", "Lupo", "Grifo"] },
];

/** Callsigns for support roles. */
export const AWACS_527 = ["Scout", "Lookout", "Sunking", "Tiger", "Mother Bear", "Cyclone", "Ghost", "Eagle Eye", "Falcon Eye"];
export const DCS_AWACS = ["Overlord", "Magic", "Wizard", "Focus", "Darkstar"];
export const DCS_TANKER = ["Texaco", "Arco", "Shell"];
export const DCS_JTAC = ["Axeman", "Darknight", "Warrior", "Pointer", "Eyeball", "Moonbeam", "Whiplash", "Finger", "Pinpoint", "Ferret", "Shaba", "Playboy", "Hammer", "Jaguar", "Deathstar", "Anvil", "Firefly", "Mantis", "Badger"];
/** Carriers and amphibious ships of the 527th (name, callsign, letters, frequency) for carrier ATC. */
export const SHIPS_527 = [
  { hull: "CV-59", callsign: "Handbook", code: "QJ", freq: "259.500" }, { hull: "CV-60", callsign: "Fairfield", code: "CX", freq: "260.500" }, { hull: "CV-61", callsign: "Gray Eagle", code: "AQ", freq: "261.500" },
  { hull: "CVN-71", callsign: "Rough Rider", code: "TR", freq: "301.500" }, { hull: "CVN-72", callsign: "Union", code: "TB", freq: "302.500" }, { hull: "CVN-73", callsign: "Warfighter", code: "GW", freq: "303.500" },
  { hull: "CVN-74", callsign: "Courage", code: "JS", freq: "304.500" }, { hull: "CVN-75", callsign: "Lone Warrior", code: "KU", freq: "305.500" },
  { hull: "LHA-1", callsign: "Proud Eagle", code: "MZ", freq: "311.500" }, { hull: "LHA-2", callsign: "Saipan", code: "WR", freq: "312.500" },
];

export type CallsignGroup = { key?: string; label: string; names: string[] };
export type CallsignTab = { id: "dcs" | "527" | "sugg" | "all"; groups: CallsignGroup[] };
/** The four tabs of the callsign menu for an aircraft and the event's participant roles. */
export function callsignTabs(aircraft: string, access: string[] = []): CallsignTab[] {
  const sugg = [...GENERAL_527.filter((l) => l.match?.test(aircraft)), ...CALLSIGN_LISTS.filter((l) => l.match?.test(aircraft))];
  const allies = ALLIED.filter((a) => access.includes(a.role));
  const rest = [...CALLSIGN_LISTS.filter((l) => !sugg.includes(l)), ...GENERAL_527.filter((l) => !sugg.includes(l)), ...allies];
  return [
    { id: "dcs", groups: [{ label: "DCS", names: dcsDefaults(aircraft) }] },
    { id: "527", groups: [{ label: "527th", names: SQUAD_527 }] },
    { id: "sugg", groups: sugg.map((l) => ({ key: l.key, label: l.label, names: l.names })) },
    { id: "all", groups: rest.map((l) => ({ key: l.key, label: l.label, names: l.names })) },
  ];
}
/** Search over every tab: by name or by section (e.g. "RAF"). */
export function searchCallsigns(tabs: CallsignTab[], q: string): CallsignGroup[] {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  const out: CallsignGroup[] = [];
  for (const t of tabs) for (const g of t.groups) {
    const names = g.label.toLowerCase().includes(s) || g.key?.toLowerCase() === s ? g.names : g.names.filter((n) => n.toLowerCase().includes(s));
    if (names.length && !out.some((o) => o.label === g.label)) out.push({ label: g.label, names });
  }
  return out;
}
