insert into markets values ('DK') on conflict do nothing;
insert into locations values ('DK','Copenhagen Airport'),('DK','Billund Airport') on conflict do nothing;
insert into competitors values ('Hertz'),('Sixt'),('Avis'),('Europcar'),('Budget') on conflict do nothing;
insert into vehicle_categories values ('Economy'),('Compact'),('SUV') on conflict do nothing;
