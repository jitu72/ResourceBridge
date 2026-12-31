-- ResourceBridge Edge — synthetic demo seed (apply AFTER schema.sql)
-- All people/resources below are invented demo data for judges/tests only.
-- Passwords are PBKDF2-HMAC-SHA256, 100000 iterations, hex salt+hash
-- (see scripts/hash-password.mjs). Demo passwords are documented in /docs.
--   admin@resourcebridge.demo      / AdminDemo!2026
--   moderator@resourcebridge.demo  / ModeratorDemo!2026
--   provider@resourcebridge.demo   / ProviderDemo!2026
--   provider2@resourcebridge.demo  / Provider2Demo!2026
--   requester@resourcebridge.demo  / RequesterDemo!2026
--   requester2@resourcebridge.demo / Requester2Demo!2026
-- Money is BDT poisha (100 poisha = BDT 1). market_rate_per_day_poisha is an
-- invented demo benchmark used only for the labelled estimated-savings figure.

INSERT OR IGNORE INTO users (id, email, name, password_salt, password_hash, role, status, locale) VALUES
(1,'admin@resourcebridge.demo','Demo Admin','a11ce00000000001a11ce00000000001','cbc3d5404ef36294299b2f72eb8ead0289f36336c6057076d44b82c976e4074e','admin','active','en'),
(2,'moderator@resourcebridge.demo','Demo Moderator','b22d000000000002b22d000000000002','c63004928894c707cd58a0594bbf2c684431239caa8176cada0b4373a48bf365','moderator','active','en'),
(3,'provider@resourcebridge.demo','Demo Provider (Rahim)','c33e000000000003c33e000000000003','2080ea191b385adc0d723ff1fab929f3599d5a8426ed3a321c920a92d0f450b6','provider','active','en'),
(4,'provider2@resourcebridge.demo','Demo Provider 2 (Selina)','d44f000000000004d44f000000000004','4c13d4fcf8611f89602665a9248abc5b75cdcf8fa8dbfc2254cc31e4ea5f882c','provider','active','bn'),
(5,'requester@resourcebridge.demo','Demo Requester','e55a000000000005e55a000000000005','04747dd894158c905352bce45335b6a187e1e61ad2ea4e7ccc3b6eccaaabced3','requester','active','en'),
(6,'requester2@resourcebridge.demo','Demo Requester 2','f66b000000000006f66b000000000006','4a548eadafbae86183e80b9d5986d1b4fa6d1eb7f0d419c34e0f9ff80d7ae52c','requester','active','bn');

INSERT OR IGNORE INTO resources (id, provider_id, title, category, description, location, tags, quantity, price_per_day_poisha, market_rate_per_day_poisha, available_from, available_to, status) VALUES
(1,3,'Community hall for study circles','venue','Bright hall seating 40 people, suitable for classes, workshops and community meetings.','Dhaka','hall,classroom,meeting,workshop',1,0,500000,'2026-01-01T00:00:00.000Z','2027-12-31T00:00:00.000Z','active'),
(2,3,'HD projector with screen','equipment','HD projector with HDMI cable and pull-down screen, good for classrooms.','Dhaka','projector,screen,hdmi,presentation',4,50000,80000,'2026-01-01T00:00:00.000Z','2027-12-31T00:00:00.000Z','active'),
(3,4,'Laptop set for training (10 units)','equipment','Ten refurbished laptops for digital literacy training, chargers included.','Dhaka','laptop,training,computer',10,0,50000,'2026-01-01T00:00:00.000Z','2027-12-31T00:00:00.000Z','active'),
(4,4,'Science kit for schools','equipment','Hands-on science kit: scales, magnets, lenses and model sets for class demos.','Chattogram','science,kit,school,experiment',2,20000,30000,'2026-01-01T00:00:00.000Z','2027-12-31T00:00:00.000Z','active'),
(5,3,'Coding mentor hours','mentorship','Two hours of introductory coding mentoring for student groups, online or in Dhaka.','Dhaka','coding,mentor,programming,workshop',3,0,100000,'2026-01-01T00:00:00.000Z','2027-12-31T00:00:00.000Z','active'),
(6,4,'Portable generator (small)','equipment','Small portable generator for outdoor events and backup power.','Sylhet','generator,power,outdoor',1,150000,200000,'2026-01-01T00:00:00.000Z','2027-12-31T00:00:00.000Z','active'),
(7,3,'Extra chairs and tables set','venue','Stackable chairs and folding tables for events up to 60 people.','Dhaka','chairs,tables,event',20,10000,15000,'2026-01-01T00:00:00.000Z','2027-12-31T00:00:00.000Z','paused'),
(8,4,'Khulna public library reading room set','venue','Reading room with tables and chairs for a public library study group in Khulna.','Khulna','library,reading,study,classroom',1,0,300000,'2026-01-01T00:00:00.000Z','2027-12-31T00:00:00.000Z','active'),
(9,4,'Rajshahi science lab demo kit','equipment','Basic physics and chemistry demo kit for a Rajshahi college science class.','Rajshahi','science,laboratory,kit,school',2,25000,40000,'2026-01-01T00:00:00.000Z','2027-12-31T00:00:00.000Z','active');

INSERT OR IGNORE INTO bookings (id, resource_id, requester_id, provider_id, start_at, ends_at, quantity, purpose, status, reviewed_by) VALUES
(1,2,5,3,'2027-01-10T09:00:00.000Z','2027-01-10T17:00:00.000Z',1,'Classroom presentation day','approved',3),
(2,1,6,3,'2027-02-01T09:00:00.000Z','2027-02-01T12:00:00.000Z',1,'Weekend study circle','pending',NULL),
(3,3,5,4,'2027-01-15T09:00:00.000Z','2027-01-17T17:00:00.000Z',5,'Digital literacy training','pending',NULL);

INSERT OR IGNORE INTO proposals (id, requester_id, provider_id, resource_id, title, message, needed_by, budget_poisha, status) VALUES
(1,5,3,2,'Need projector for school class','We run a free class for 35 students and need a projector next month. Can you lend one for a day?','2027-01-20T00:00:00.000Z',0,'open'),
(2,6,NULL,NULL,'Looking for volunteer coding mentor','A youth group in Dhaka is looking for a coding mentor for Saturday afternoons.','2027-02-15T00:00:00.000Z',0,'open');

-- Synthetic Bangladesh institution profiles owned by the demo requesters.
-- Budgets are BDT poisha (e.g. 5000000 = BDT 50,000).
INSERT OR IGNORE INTO organizations (id, owner_id, name, org_type, district, description, shared_objectives, budget_poisha) VALUES
(1,5,'Dhaka Community Learning Centre','community_centre','Dhaka','Free weekend classes for school students in Mirpur, Dhaka.','classroom projector training workshop students',5000000),
(2,6,'Sylhet Youth Coding Club','youth_club','Sylhet','Saturday coding circles for college students in Sylhet.','coding mentor programming workshop students',2000000),
(3,5,'Chattogram School Science Club','school','Chattogram','Hands-on science demonstrations for school students.','science school experiment classroom kit',3000000);
INSERT OR IGNORE INTO resource_locations VALUES
(1,23.8103,90.4125),(2,23.8103,90.4125),(3,23.8103,90.4125),(4,22.3569,91.7832),(5,23.8103,90.4125),(6,24.8949,91.8687),(7,23.8103,90.4125),(8,22.8456,89.5403),(9,24.3745,88.6042);
INSERT OR IGNORE INTO organization_locations VALUES (1,23.8103,90.4125),(2,24.8949,91.8687),(3,22.3569,91.7832);
INSERT OR IGNORE INTO resource_institutions VALUES (1,1),(2,1),(3,2),(4,3),(5,1),(6,2),(7,1),(8,3),(9,3);
