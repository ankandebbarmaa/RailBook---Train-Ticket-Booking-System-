-- 1. Add Silchar (SCL) and Barasat (BT) stations
INSERT INTO public.stations (station_name, station_code, city, state)
VALUES
  ('Silchar Railway Station', 'SCL', 'Silchar', 'Assam'),
  ('Barasat Junction', 'BT', 'Barasat', 'West Bengal')
ON CONFLICT (station_code) DO NOTHING;

-- 2. Seed Silchar/Barasat + unserved station trains + bidirectional return corridors + 31-day schedules & 6-class inventory
DO $seed$
DECLARE
  v_train_id UUID;
  v_src RECORD;
  v_stop RECORD;
  v_max_dist INTEGER;
  v_seq INTEGER;
  v_d INTEGER;
  v_sch_id UUID;
  v_base_sl INTEGER;
BEGIN
  CREATE TEMP TABLE IF NOT EXISTS _new_trains (
    tnum TEXT,
    tname TEXT,
    tdesc TEXT,
    sl_fare INTEGER,
    stops TEXT[]
  ) ON COMMIT DROP;

  INSERT INTO _new_trains (tnum, tname, tdesc, sl_fare, stops) VALUES
  (
    '13174',
    'Agartala - Silchar - Barasat - Sealdah Kanchanjunga Demo',
    'North-East & Bengal connector linking Agartala, Silchar, Guwahati, NJP, Barasat, and Sealdah.',
    690,
    ARRAY[
      'AGTL|06:00|0|0',
      'SCL|09:30|0|185',
      'GHY|16:40|0|510',
      'NJP|23:55|0|915',
      'MLDT|04:15|1|1150',
      'BWN|07:35|1|1355',
      'BT|09:20|1|1445',
      'SDAH|10:05|1|1468',
      'KOAA|10:25|1|1476'
    ]
  ),
  (
    '13173',
    'Sealdah - Barasat - Silchar - Agartala Kanchanjunga Return Demo',
    'Daily Bengal to North-East corridor train via Barasat Junction, Malda Town, NJP, Guwahati, and Silchar.',
    690,
    ARRAY[
      'KOAA|06:20|0|0',
      'SDAH|06:45|0|8',
      'BT|07:25|0|31',
      'BWN|09:10|0|121',
      'MLDT|12:30|0|326',
      'NJP|16:45|0|561',
      'GHY|23:50|0|966',
      'SCL|07:10|1|1291',
      'AGTL|10:45|1|1476'
    ]
  ),
  (
    '12515',
    'Silchar - Barasat - Chennai - Thiruvananthapuram Superfast Demo',
    'Long-haul superfast connecting Silchar & Barasat across East & South India.',
    1080,
    ARRAY[
      'SCL|19:50|0|0',
      'GHY|03:10|1|325',
      'NJP|10:20|1|730',
      'MLDT|14:30|1|965',
      'BT|19:35|1|1260',
      'HWH|20:35|1|1295',
      'KGP|22:25|1|1410',
      'BBS|03:00|2|1730',
      'VSKP|09:15|2|2175',
      'SC|19:40|2|2825',
      'MAS|06:20|3|3120',
      'SBC|12:10|3|3480',
      'ERS|21:30|3|3920',
      'TVC|01:25|4|4135'
    ]
  ),
  (
    '12516',
    'Silchar - Barasat - New Delhi Poorvottar Demo',
    'Express service from Silchar through Barasat, Patna, Prayagraj, and Kanpur to New Delhi.',
    980,
    ARRAY[
      'SCL|14:15|0|0',
      'GHY|21:30|0|325',
      'NJP|04:40|1|730',
      'BT|13:10|1|1260',
      'ASN|16:25|1|1455',
      'PNBE|22:10|1|1795',
      'PRYJ|03:40|2|2160',
      'CNB|06:15|2|2355',
      'NDLS|12:10|2|2795'
    ]
  ),
  (
    '12702',
    'Secunderabad - Visakhapatnam - Puri - Howrah East Coast Demo',
    'Fast eastern coastal rail linking Secunderabad, Hyderabad, Visakhapatnam, Bhubaneswar, Puri, and Howrah.',
    760,
    ARRAY[
      'SC|06:30|0|0',
      'HYB|06:55|0|10',
      'VSKP|17:20|0|695',
      'BBS|23:30|0|1140',
      'PURI|00:50|1|1205',
      'KGP|06:10|1|1570',
      'HWH|08:15|1|1685'
    ]
  ),
  (
    '12701',
    'Howrah - Visakhapatnam - Secunderabad East Coast Return Demo',
    'Daily corridor from Howrah to Visakhapatnam, Hyderabad, and Secunderabad.',
    760,
    ARRAY[
      'HWH|11:45|0|0',
      'KGP|13:35|0|115',
      'BBS|18:30|0|480',
      'VSKP|00:40|1|925',
      'HYB|11:15|1|1610',
      'SC|11:45|1|1620'
    ]
  ),
  (
    '12802',
    'Howrah - Ranchi - Jabalpur - Bhopal - Mumbai Demo',
    'Central India connector linking Howrah, Tatanagar, Ranchi, Jabalpur, Bhopal, and Mumbai.',
    840,
    ARRAY[
      'HWH|17:30|0|0',
      'KGP|19:15|0|115',
      'TATA|21:10|0|250',
      'RNC|00:15|1|415',
      'PRYJ|09:20|1|1045',
      'JBP|14:55|1|1410',
      'BPL|19:45|1|1745',
      'LTT|08:40|2|2560',
      'CSMT|09:20|2|2576'
    ]
  ),
  (
    '12801',
    'Mumbai - Bhopal - Jabalpur - Ranchi - Howrah Return Demo',
    'Daily central rail corridor back from Mumbai to Bhopal, Jabalpur, Ranchi, and Howrah.',
    840,
    ARRAY[
      'CSMT|16:40|0|0',
      'LTT|17:15|0|16',
      'BPL|05:30|1|831',
      'JBP|10:20|1|1166',
      'PRYJ|15:50|1|1531',
      'RNC|00:45|2|2161',
      'TATA|03:50|2|2326',
      'KGP|05:45|2|2461',
      'HWH|07:45|2|2576'
    ]
  ),
  (
    '12904',
    'Amritsar - Old Delhi - Bandra Terminus Golden Temple Demo',
    'Punjab-Delhi-Mumbai western corridor covering Old Delhi (DLI) and Bandra Terminus (BDTS).',
    790,
    ARRAY[
      'ASR|18:55|0|0',
      'CDG|22:40|0|245',
      'DLI|03:15|1|488',
      'NDLS|03:45|1|492',
      'NZM|04:10|1|500',
      'BRC|17:45|1|1485',
      'ST|19:30|1|1615',
      'BDTS|23:35|1|1865'
    ]
  ),
  (
    '12903',
    'Bandra Terminus - Old Delhi - Amritsar Golden Temple Return Demo',
    'Daily Bandra Terminus to Old Delhi, Chandigarh, and Amritsar superfast service.',
    790,
    ARRAY[
      'BDTS|18:45|0|0',
      'ST|22:15|0|250',
      'BRC|00:05|1|380',
      'NZM|13:55|1|1365',
      'NDLS|14:25|1|1373',
      'DLI|14:55|1|1377',
      'CDG|19:15|1|1620',
      'ASR|23:30|1|1865'
    ]
  ),
  (
    '12055',
    'Dehradun - New Delhi - Jammu Tawi Himalayan Demo',
    'Northern rail link connecting Dehradun, Delhi, Old Delhi, Chandigarh, Amritsar, and Jammu Tawi.',
    610,
    ARRAY[
      'DDN|05:10|0|0',
      'DLI|10:45|0|302',
      'NDLS|11:15|0|306',
      'CDG|15:05|0|552',
      'ASR|19:10|0|797',
      'JAT|23:40|0|1005'
    ]
  ),
  (
    '12056',
    'Jammu Tawi - Old Delhi - Dehradun Return Demo',
    'Daily return northern express from Jammu Tawi via Amritsar, Chandigarh, and Delhi to Dehradun.',
    610,
    ARRAY[
      'JAT|06:15|0|0',
      'ASR|10:25|0|208',
      'CDG|14:30|0|453',
      'NDLS|18:20|0|699',
      'DLI|18:50|0|703',
      'DDN|23:55|0|1005'
    ]
  ),
  (
    '12964',
    'Udaipur - Jodhpur - Jaipur - New Delhi Mewar Demo',
    'Rajasthan heritage corridor linking Udaipur City, Jodhpur, Jaipur, Agra, and New Delhi.',
    580,
    ARRAY[
      'UDZ|18:15|0|0',
      'JU|22:50|0|265',
      'JP|03:45|1|578',
      'AGC|07:20|1|818',
      'NZM|09:50|1|1005',
      'NDLS|10:15|1|1013'
    ]
  ),
  (
    '12963',
    'New Delhi - Jaipur - Jodhpur - Udaipur Mewar Return Demo',
    'Daily overnight service from New Delhi via Jaipur & Jodhpur to Udaipur City.',
    580,
    ARRAY[
      'NDLS|18:25|0|0',
      'NZM|18:50|0|8',
      'AGC|21:15|0|195',
      'JP|00:45|1|435',
      'JU|05:35|1|748',
      'UDZ|10:25|1|1013'
    ]
  );

  FOR v_src IN SELECT * FROM _new_trains LOOP
    SELECT id INTO v_train_id FROM public.trains WHERE train_number = v_src.tnum;
    IF v_train_id IS NULL THEN
      INSERT INTO public.trains (train_number, train_name, description, active)
      VALUES (v_src.tnum, v_src.tname, v_src.tdesc, true)
      RETURNING id INTO v_train_id;

      v_seq := 0;
      FOR i IN 1..array_length(v_src.stops, 1) LOOP
        DECLARE
          parts TEXT[] := string_to_array(v_src.stops[i], '|');
          st_id UUID;
        BEGIN
          SELECT id INTO st_id FROM public.stations WHERE station_code = parts[1];
          IF st_id IS NOT NULL THEN
            v_seq := v_seq + 1;
            INSERT INTO public.train_stops (
              train_id, station_id, stop_sequence, arrival_time, departure_time, day_offset, distance_from_origin
            ) VALUES (
              v_train_id,
              st_id,
              v_seq,
              parts[2]::TIME,
              (parts[2]::TIME + INTERVAL '5 minutes')::TIME,
              parts[3]::INTEGER,
              parts[4]::INTEGER
            )
            ON CONFLICT DO NOTHING;
          END IF;
        END;
      END LOOP;
    END IF;
  END LOOP;

  CREATE TEMP TABLE IF NOT EXISTS _reverse_pairs (
    orig_num TEXT,
    rev_num TEXT,
    rev_name TEXT
  ) ON COMMIT DROP;

  INSERT INTO _reverse_pairs (orig_num, rev_num, rev_name) VALUES
  ('12301', '12302', 'New Delhi - Howrah Rajdhani Return Demo'),
  ('12305', '12306', 'New Delhi - Kolkata Grand Trunk Return Demo'),
  ('12313', '12314', 'New Delhi - Sealdah Rajdhani Return Demo'),
  ('12381', '12382', 'New Delhi - Howrah Poorva Return Demo'),
  ('12262', '12261', 'Mumbai Central - Sealdah Duronto Return Demo'),
  ('12860', '12859', 'Mumbai CSMT - Howrah Gitanjali Return Demo'),
  ('12102', '12101', 'Mumbai LTT - Shalimar Jnaneswari Return Demo'),
  ('12951', '12952', 'New Delhi - Mumbai Central Western Return Demo'),
  ('12245', '12246', 'Bengaluru - Howrah Tech Return Demo'),
  ('12841', '12842', 'Chennai - Kolkata Coastal Return Demo'),
  ('12837', '12838', 'Puri - Howrah Coastal Return Demo'),
  ('13149', '13150', 'New Jalpaiguri - Sealdah Kanchan Return Demo'),
  ('12505', '12506', 'Kolkata - Guwahati Brahmaputra Return Demo'),
  ('12123', '12124', 'Pune - Mumbai CSMT Deccan Queen Return Demo'),
  ('12267', '12268', 'Ahmedabad - Mumbai Central Duronto Return Demo');

  FOR v_src IN SELECT * FROM _reverse_pairs LOOP
    IF NOT EXISTS (SELECT 1 FROM public.trains WHERE train_number = v_src.rev_num) THEN
      DECLARE
        orig_id UUID;
        new_id UUID;
      BEGIN
        SELECT id INTO orig_id FROM public.trains WHERE train_number = v_src.orig_num;
        IF orig_id IS NOT NULL THEN
          SELECT COALESCE(MAX(distance_from_origin), 1000) INTO v_max_dist
          FROM public.train_stops WHERE train_id = orig_id;

          INSERT INTO public.trains (train_number, train_name, description, active)
          VALUES (
            v_src.rev_num,
            v_src.rev_name,
            'Return daily demonstration service matching trunk schedule #' || v_src.orig_num,
            true
          )
          RETURNING id INTO new_id;

          v_seq := 0;
          FOR v_stop IN
            SELECT station_id, departure_time, arrival_time, distance_from_origin
            FROM public.train_stops
            WHERE train_id = orig_id
            ORDER BY stop_sequence DESC
          LOOP
            v_seq := v_seq + 1;
            DECLARE
              rev_dist INTEGER := GREATEST(0, v_max_dist - v_stop.distance_from_origin);
              rev_day INTEGER := CASE WHEN rev_dist > 950 THEN 1 ELSE 0 END;
              base_t TIME := ('06:00'::TIME + ((v_seq - 1) * INTERVAL '2 hours 35 minutes'))::TIME;
            BEGIN
              INSERT INTO public.train_stops (
                train_id, station_id, stop_sequence, arrival_time, departure_time, day_offset, distance_from_origin
              ) VALUES (
                new_id,
                v_stop.station_id,
                v_seq,
                base_t,
                (base_t + INTERVAL '5 minutes')::TIME,
                rev_day,
                rev_dist
              );
            END;
          END LOOP;
        END IF;
      END;
    END IF;
  END LOOP;

  FOR v_src IN
    SELECT tr.id, tr.train_number, COALESCE(MAX(ts.distance_from_origin), 1000) AS max_d
    FROM public.trains tr
    LEFT JOIN public.train_stops ts ON ts.train_id = tr.id
    WHERE tr.active = true
    GROUP BY tr.id, tr.train_number
  LOOP
    v_base_sl := GREATEST(320, LEAST(1150, ROUND(v_src.max_d * 0.48)::INTEGER));

    FOR v_d IN 0..30 LOOP
      INSERT INTO public.train_schedules (train_id, journey_date, active)
      VALUES (v_src.id, CURRENT_DATE + v_d, true)
      ON CONFLICT (train_id, journey_date) DO NOTHING;

      SELECT id INTO v_sch_id
      FROM public.train_schedules
      WHERE train_id = v_src.id AND journey_date = CURRENT_DATE + v_d;

      IF v_sch_id IS NOT NULL THEN
        INSERT INTO public.seat_inventory (schedule_id, travel_class, total_seats, available_seats, fare)
        VALUES
          (v_sch_id, '2S', 140, 96 + ((v_d * 7) % 38), GREATEST(180, ROUND(v_base_sl * 0.55))),
          (v_sch_id, 'SL', 120, 68 + ((v_d * 5) % 44), v_base_sl),
          (v_sch_id, 'CC', 78,  42 + ((v_d * 3) % 30), ROUND(v_base_sl * 1.9)),
          (v_sch_id, '3A', 96,  38 + ((v_d * 9) % 48), ROUND(v_base_sl * 2.65)),
          (v_sch_id, '2A', 48,  14 + ((v_d * 5) % 28), ROUND(v_base_sl * 3.85)),
          (v_sch_id, '1A', 24,  CASE WHEN v_d % 4 = 0 THEN 4 ELSE 10 + (v_d % 10) END, ROUND(v_base_sl * 6.4))
        ON CONFLICT (schedule_id, travel_class) DO NOTHING;
      END IF;
    END LOOP;
  END LOOP;
END $seed$;
