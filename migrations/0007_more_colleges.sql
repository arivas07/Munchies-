-- More colleges, a fuller Gonzaga list, and a note per college (e.g. "only works on campus").
ALTER TABLE colleges ADD COLUMN note TEXT;

-- Gonzaga says its off-campus Bulldog Bucks places are all within walking distance, so chain names
-- (McDonald's, Domino's...) should only match the locations right by campus.
UPDATE colleges SET radius_mi = 1.5 WHERE key = 'gonzaga';

-- Gonzaga's "Bulldog Bucks Welcomed Here" list (plus Rincon Tapatio, reported by a Gonzaga student).
INSERT INTO college_places (college_key, name_key, place_name, source, created_at) SELECT 'gonzaga', 'mcdonalds', 'McDonald''s', 'official', 1796950000000 WHERE NOT EXISTS (SELECT 1 FROM college_places WHERE college_key = 'gonzaga' AND name_key = 'mcdonalds');
INSERT INTO college_places (college_key, name_key, place_name, source, created_at) SELECT 'gonzaga', 'dominos', 'Domino''s', 'official', 1796950000000 WHERE NOT EXISTS (SELECT 1 FROM college_places WHERE college_key = 'gonzaga' AND name_key = 'dominos');
INSERT INTO college_places (college_key, name_key, place_name, source, created_at) SELECT 'gonzaga', 'rincontapatio', 'Rincon Tapatio', 'official', 1796950000000 WHERE NOT EXISTS (SELECT 1 FROM college_places WHERE college_key = 'gonzaga' AND name_key = 'rincontapatio');
INSERT INTO college_places (college_key, name_key, place_name, source, created_at) SELECT 'gonzaga', 'arctos', 'Arctos Coffee & Roasting', 'official', 1796950000000 WHERE NOT EXISTS (SELECT 1 FROM college_places WHERE college_key = 'gonzaga' AND name_key = 'arctos');
INSERT INTO college_places (college_key, name_key, place_name, source, created_at) SELECT 'gonzaga', 'clarksfork', 'Clark''s Fork', 'official', 1796950000000 WHERE NOT EXISTS (SELECT 1 FROM college_places WHERE college_key = 'gonzaga' AND name_key = 'clarksfork');
INSERT INTO college_places (college_key, name_key, place_name, source, created_at) SELECT 'gonzaga', 'dinardis', 'Dinardi''s Pizza & Pasta', 'official', 1796950000000 WHERE NOT EXISTS (SELECT 1 FROM college_places WHERE college_key = 'gonzaga' AND name_key = 'dinardis');
INSERT INTO college_places (college_key, name_key, place_name, source, created_at) SELECT 'gonzaga', 'frugals', 'Frugals', 'official', 1796950000000 WHERE NOT EXISTS (SELECT 1 FROM college_places WHERE college_key = 'gonzaga' AND name_key = 'frugals');
INSERT INTO college_places (college_key, name_key, place_name, source, created_at) SELECT 'gonzaga', 'modpizza', 'MOD Pizza', 'official', 1796950000000 WHERE NOT EXISTS (SELECT 1 FROM college_places WHERE college_key = 'gonzaga' AND name_key = 'modpizza');
INSERT INTO college_places (college_key, name_key, place_name, source, created_at) SELECT 'gonzaga', 'houstonhotchicken', 'Houston Hot Chicken', 'official', 1796950000000 WHERE NOT EXISTS (SELECT 1 FROM college_places WHERE college_key = 'gonzaga' AND name_key = 'houstonhotchicken');

INSERT OR IGNORE INTO colleges (key, name, card_name, nickname, lat, lon, radius_mi, note, created_at) VALUES
  ('northeastern', 'Northeastern University', 'Husky Dollars', NULL, 42.3398, -71.0892, 0.7,
   'Husky Dollars work at a list of off-campus spots near campus (Dining Dollars only at restaurants, markets and cafés).', 1796950000000),
  ('montana', 'University of Montana', 'Griz Card UMoney', NULL, 46.8597, -113.9849, 1.5,
   'UMoney on your Griz Card works at some off-campus places. Bear Bucks only work on campus.', 1796950000000),
  ('montanastate', 'Montana State University', 'CatCash', NULL, 45.6670, -111.0546, 1.5,
   'CatCash works almost everywhere on campus, and at some off-campus places through Grubhub. Mark the ones you know.', 1796950000000),
  ('easternoregon', 'Eastern Oregon University', 'Mountie Bucks', NULL, 45.3227, -118.0879, 1,
   'Mountie Bucks are for campus dining. If an off-campus place takes them, mark it so others know.', 1796950000000),
  ('oregonstate', 'Oregon State University', 'Orange Cash', NULL, 44.5646, -123.2780, 1,
   'Orange Cash works at campus dining and markets. If an off-campus place takes it, mark it so others know.', 1796950000000),
  ('oregon', 'University of Oregon', 'Duck Bucks', NULL, 44.0448, -123.0726, 1,
   'Duck Bucks work at places across campus. If an off-campus place takes them, mark it so others know.', 1796950000000);

-- Starting lists from each school's card page; students add the rest.
INSERT INTO college_places (college_key, name_key, place_name, source, created_at) SELECT 'northeastern', 'ameliascluck', 'Amelia''s Cluck and Smash', 'official', 1796950000000 WHERE NOT EXISTS (SELECT 1 FROM college_places WHERE college_key = 'northeastern' AND name_key = 'ameliascluck');
INSERT INTO college_places (college_key, name_key, place_name, source, created_at) SELECT 'northeastern', 'bakalao', 'BaKala''O Kitchenette', 'official', 1796950000000 WHERE NOT EXISTS (SELECT 1 FROM college_places WHERE college_key = 'northeastern' AND name_key = 'bakalao');
INSERT INTO college_places (college_key, name_key, place_name, source, created_at) SELECT 'northeastern', 'merengueexpress', 'Merengue Express', 'official', 1796950000000 WHERE NOT EXISTS (SELECT 1 FROM college_places WHERE college_key = 'northeastern' AND name_key = 'merengueexpress');
INSERT INTO college_places (college_key, name_key, place_name, source, created_at) SELECT 'northeastern', 'wingsoverboston', 'Wings Over Boston', 'official', 1796950000000 WHERE NOT EXISTS (SELECT 1 FROM college_places WHERE college_key = 'northeastern' AND name_key = 'wingsoverboston');
INSERT INTO college_places (college_key, name_key, place_name, source, created_at) SELECT 'northeastern', 'pokestation', 'Poke Station', 'official', 1796950000000 WHERE NOT EXISTS (SELECT 1 FROM college_places WHERE college_key = 'northeastern' AND name_key = 'pokestation');
INSERT INTO college_places (college_key, name_key, place_name, source, created_at) SELECT 'northeastern', 'fiveguys', 'Five Guys', 'official', 1796950000000 WHERE NOT EXISTS (SELECT 1 FROM college_places WHERE college_key = 'northeastern' AND name_key = 'fiveguys');
INSERT INTO college_places (college_key, name_key, place_name, source, created_at) SELECT 'northeastern', 'panera', 'Panera Bread', 'official', 1796950000000 WHERE NOT EXISTS (SELECT 1 FROM college_places WHERE college_key = 'northeastern' AND name_key = 'panera');
INSERT INTO college_places (college_key, name_key, place_name, source, created_at) SELECT 'northeastern', 'mamacita', 'Mamacita Mexican Eats', 'official', 1796950000000 WHERE NOT EXISTS (SELECT 1 FROM college_places WHERE college_key = 'northeastern' AND name_key = 'mamacita');
INSERT INTO college_places (college_key, name_key, place_name, source, created_at) SELECT 'northeastern', 'blazepizza', 'Blaze Pizza', 'official', 1796950000000 WHERE NOT EXISTS (SELECT 1 FROM college_places WHERE college_key = 'northeastern' AND name_key = 'blazepizza');
INSERT INTO college_places (college_key, name_key, place_name, source, created_at) SELECT 'northeastern', 'descendant', 'Descendant Detroit Style Pizza', 'official', 1796950000000 WHERE NOT EXISTS (SELECT 1 FROM college_places WHERE college_key = 'northeastern' AND name_key = 'descendant');
INSERT INTO college_places (college_key, name_key, place_name, source, created_at) SELECT 'northeastern', 'giovannis', 'Giovanni''s Market', 'official', 1796950000000 WHERE NOT EXISTS (SELECT 1 FROM college_places WHERE college_key = 'northeastern' AND name_key = 'giovannis');
INSERT INTO college_places (college_key, name_key, place_name, source, created_at) SELECT 'northeastern', 'starmarket', 'Star Market', 'official', 1796950000000 WHERE NOT EXISTS (SELECT 1 FROM college_places WHERE college_key = 'northeastern' AND name_key = 'starmarket');
INSERT INTO college_places (college_key, name_key, place_name, source, created_at) SELECT 'montana', 'liquidplanet', 'Liquid Planet Grille', 'official', 1796950000000 WHERE NOT EXISTS (SELECT 1 FROM college_places WHERE college_key = 'montana' AND name_key = 'liquidplanet');
