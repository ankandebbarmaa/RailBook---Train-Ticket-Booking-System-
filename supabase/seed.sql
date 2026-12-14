-- RailBook Demonstration Seed Data
-- Note: All train numbers, schedules, fares, and seat counts are fictional educational demonstration records.

INSERT INTO public.stations (station_name, station_code, city, state) VALUES
  ('New Delhi Railway Station', 'NDLS', 'New Delhi', 'Delhi'),
  ('Mumbai Central', 'MMCT', 'Mumbai', 'Maharashtra'),
  ('Howrah Junction', 'HWH', 'Howrah', 'West Bengal'),
  ('Kolkata Terminal', 'KOAA', 'Kolkata', 'West Bengal'),
  ('MGR Chennai Central', 'MAS', 'Chennai', 'Tamil Nadu'),
  ('KSR Bengaluru City', 'SBC', 'Bengaluru', 'Karnataka'),
  ('Patna Junction', 'PNBE', 'Patna', 'Bihar'),
  ('Guwahati Junction', 'GHY', 'Guwahati', 'Assam'),
  ('Bhopal Junction', 'BPL', 'Bhopal', 'Madhya Pradesh'),
  ('Hyderabad Deccan', 'HYB', 'Hyderabad', 'Telangana'),
  ('Jaipur Junction', 'JP', 'Jaipur', 'Rajasthan'),
  ('Varanasi Junction', 'BSB', 'Varanasi', 'Uttar Pradesh')
ON CONFLICT (station_code) DO NOTHING;

INSERT INTO public.trains (train_number, train_name, description, active) VALUES
  ('12301', 'Howrah - New Delhi Rajdhani Demo', 'High-priority overnight express connecting Eastern India to New Delhi via Patna and Varanasi.', true),
  ('12951', 'Mumbai - New Delhi Western Demo Express', 'Fast corridor service from Mumbai Central to New Delhi with an intermediate halt at Bhopal.', true),
  ('12245', 'Howrah - Bengaluru Tech Demo Express', 'Inter-metro express linking Howrah, Chennai Central, and KSR Bengaluru City.', true),
  ('12621', 'Chennai - New Delhi Dakshin Demo Express', 'Long-distance trunk route linking Chennai Central, Hyderabad, and Bhopal to New Delhi.', true),
  ('12001', 'Bhopal - New Delhi Shatabdi Demo', 'Daytime executive chair and AC sleeper demonstration train from Bhopal to New Delhi.', true),
  ('12505', 'Guwahati - Kolkata Brahmaputra Demo', 'Scenic eastern rail corridor connecting Guwahati to Kolkata Terminal.', true),
  ('12309', 'Patna - New Delhi Magadh Demo Express', 'Direct overnight service from Patna Junction to New Delhi via Varanasi.', true),
  ('12723', 'Hyderabad - New Delhi Deccan Demo', 'Daily overnight link between Hyderabad Deccan, Bhopal, and New Delhi.', true),
  ('12841', 'Kolkata - Chennai Coastal Demo Express', 'East-coast express linking Kolkata Terminal, Howrah, and MGR Chennai Central.', true),
  ('12955', 'Mumbai - Jaipur Aravalli Demo Express', 'Western demonstration express connecting Mumbai Central to Jaipur Junction.', true)
ON CONFLICT (train_number) DO NOTHING;

-- Generate 30 days of upcoming schedules and seat inventory for all active trains
INSERT INTO public.train_schedules (train_id, journey_date, active)
SELECT t.id, (CURRENT_DATE + gs.day_offset)::DATE, true
FROM public.trains t
CROSS JOIN generate_series(0, 29) AS gs(day_offset)
ON CONFLICT (train_id, journey_date) DO NOTHING;

-- Note: To promote a registered user to Administrator for demonstration/viva:
-- UPDATE public.profiles SET role = 'admin' WHERE email = 'your-admin-email@example.com';
