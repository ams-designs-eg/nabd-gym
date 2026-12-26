-- ---------- seed ----------
insert into public.plans (id, name, price, months, per, best, features, sort) values
 ('m1','شهري',750,1,'/ شهر',false,
  '[["دخول غير محدود للنادي",true],["٤ حصص جماعية شهريًا",true],["جدول تمارين شخصي",true],["متابعة الكوتش داخل التطبيق",false]]',1),
 ('m3','3 شهور',1990,3,'/ ٣ شهور',true,
  '[["دخول غير محدود للنادي",true],["١٢ حصة جماعية",true],["جدول تمارين شخصي",true],["متابعة الكوتش داخل التطبيق",true]]',2),
 ('m12','سنوي',6900,12,'/ سنة',false,
  '[["دخول غير محدود للنادي",true],["حصص جماعية غير محدودة",true],["جدول تمارين شخصي",true],["متابعة الكوتش داخل التطبيق",true]]',3)
on conflict (id) do update set name=excluded.name, price=excluded.price, months=excluded.months,
  per=excluded.per, best=excluded.best, features=excluded.features, sort=excluded.sort;

insert into public.classes (id, day_index, time_label, name, coach, duration, capacity) values
 ('sa1',0,'7:00 ص','HIIT حرق','كوتش مازن',45,16),
 ('sa2',0,'6:30 م','حديد — دفع','كوتش هاني',60,14),
 ('sa3',0,'8:00 م','يوغا استشفاء','كوتش سلمى',50,12),
 ('su1',1,'7:30 ص','كارديو جماعي','كوتش سلمى',45,18),
 ('su2',1,'7:00 م','ملاكمة','كوتش مازن',60,12),
 ('mo1',2,'7:00 ص','HIIT حرق','كوتش مازن',45,16),
 ('mo2',2,'6:00 م','حديد — سحب','كوتش هاني',60,14),
 ('mo3',2,'8:30 م','بطن وأرداف','كوتش سلمى',30,14),
 ('tu1',3,'7:30 ص','كروس فيت','كوتش هاني',50,12),
 ('tu2',3,'7:30 م','كارديو جماعي','كوتش سلمى',45,18),
 ('we1',4,'7:00 ص','حديد — دفع','كوتش هاني',60,14),
 ('we2',4,'6:30 م','HIIT حرق','كوتش مازن',45,16),
 ('th1',5,'8:00 ص','يوغا استشفاء','كوتش سلمى',50,12),
 ('th2',5,'6:00 م','ملاكمة','كوتش مازن',60,12),
 ('fr1',6,'10:00 ص','كروس فيت','كوتش هاني',50,12),
 ('fr2',6,'5:00 م','بطن وأرداف','كوتش سلمى',30,14)
on conflict (id) do update set day_index=excluded.day_index, time_label=excluded.time_label,
  name=excluded.name, coach=excluded.coach, duration=excluded.duration, capacity=excluded.capacity;
