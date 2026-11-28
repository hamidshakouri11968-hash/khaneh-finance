-- Create this test ledger once. Then add the two Auth user UUIDs using README instructions.
insert into public.ledgers (name) values ('دفتر آزمایشی خانه') returning id;
