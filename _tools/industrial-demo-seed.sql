-- Only for a newly initialized LignoX website asset sandbox.
BEGIN;
DO $sandbox$
BEGIN
    IF current_database() <> 'lignox_asset_demo' OR current_user <> 'asset_demo' THEN
        RAISE EXCEPTION 'This seed only runs in the isolated asset sandbox.';
    END IF;
    IF EXISTS (SELECT 1 FROM sales.orders WHERE tracking_code NOT LIKE 'WEBDEMO-%') THEN
        RAISE EXCEPTION 'Unrecognized orders present. Use a fresh sandbox.';
    END IF;
END
$sandbox$;

INSERT INTO sales.sales_channels(channel_id,channel_code,channel_name) VALUES
(9801,'WEBDEMO','فروشگاه آزمایشی سروستان') ON CONFLICT DO NOTHING;
INSERT INTO sales.customers(name,city,note)
SELECT name,'شهر نمایشی','داده ساختگی برای تصویربرداری'
FROM unnest(ARRAY['فروشگاه نمونه مهتاب','خانه نمونه بامداد','گالری نمونه آبان','خانه نمونه باران']) AS item(name)
WHERE NOT EXISTS (SELECT 1 FROM sales.customers c WHERE c.name=item.name);
INSERT INTO warehouse.suppliers(name,note)
SELECT name,'تأمین‌کننده ساختگی'
FROM unnest(ARRAY['ورق آزمایشی نارون','یراق نمونه گردو','پوشش نمونه سپیدار']) AS item(name)
WHERE NOT EXISTS (SELECT 1 FROM warehouse.suppliers s WHERE s.name=item.name);
INSERT INTO core.employees(employee_id,full_name,personnel_code,daily_working_hours,efficiency_percent) VALUES
(9801,'ناظر نمونه سروستان','WEBDEMO-01',8,93),
(9802,'اپراتور نمونه برش','WEBDEMO-02',8,90),
(9803,'اپراتور نمونه مونتاژ','WEBDEMO-03',8,88),
(9804,'بازرس نمونه کیفیت','WEBDEMO-04',7,94) ON CONFLICT DO NOTHING;
INSERT INTO core.stages(stage_code,label,sequence_no) VALUES
('CARPENTRY','قطعه‌سازی',1),('PAINTING','رنگ',2),('ASSEMBLY_PACKAGING','مونتاژ و بسته‌بندی',3),('QC_DONE','کنترل کیفیت',4)
ON CONFLICT DO NOTHING;
INSERT INTO core.work_stations(station_id,station_code,station_name,stage,display_order,supervisor_employee_id,capacity_method,fixed_daily_capacity_hours) VALUES
(9801,'WEBDEMO-CUT','برش CNC نمایشی','CARPENTRY',1,9801,'FIXED',16),
(9802,'WEBDEMO-FINISH','رنگ نمایشی','PAINTING',2,9801,'FIXED',8),
(9803,'WEBDEMO-ASSEMBLY','مونتاژ نمایشی','ASSEMBLY_PACKAGING',3,9801,'FIXED',14),
(9804,'WEBDEMO-QC','کنترل نهایی نمایشی','QC_DONE',4,9804,'FIXED',7) ON CONFLICT DO NOTHING;
INSERT INTO engineering.products(product_id,product_code,product_name,product_family) VALUES
(9801,'WEBDEMO-N01','میز غذاخوری نارون','میز'),
(9802,'WEBDEMO-S02','بوفه سپیدار','بوفه'),
(9803,'WEBDEMO-A03','صندلی آبان','صندلی'),
(9804,'WEBDEMO-M04','پاتختی مهتاب','پاتختی') ON CONFLICT DO NOTHING;
INSERT INTO engineering.parts_master(part_code,part_name,unit_of_measure,unit_price,current_stock)
SELECT label,name,unit,price,stock FROM (VALUES
('WEBDEMO-MDF18','ورق MDF نمایشی ۱۸','ورق',23000000,94),
('WEBDEMO-LAC','رنگ نمونه','کیلوگرم',3300000,36),
('WEBDEMO-HNG','لولای نمونه','عدد',960000,204)) p(label,name,unit,price,stock)
WHERE NOT EXISTS (SELECT 1 FROM engineering.parts_master s WHERE s.part_code=p.label);
INSERT INTO sales.orders(order_id,sales_channel_id,order_number,tracking_code,order_type,customer_name,order_date,requested_delivery_date,predicted_delivery_date,priority,notes)
SELECT 9800+i,9801,2040+i,'WEBDEMO-'||(2040+i),'BE',
 (ARRAY['فروشگاه نمونه مهتاب','خانه نمونه بامداد','گالری نمونه آبان','خانه نمونه باران'])[1+(i-1)%4],
 current_date-18+i,current_date+6+i,current_date+5+i+(i%3),i%3,'سفارش ساختگی کارخانه نمایشی سروستان'
FROM generate_series(1,12) AS x(i) ON CONFLICT DO NOTHING;
INSERT INTO sales.order_lines(line_id,order_id,line_seq,total_lines_in_order,product_id,qty_ordered,qty_produced,current_status)
SELECT 9800+i,9800+i,1,1,9801+(i-1)%4,4+i,case when i<=3 then 4+i else 0 end,
 (ARRAY['DELIVERED','QC_DONE','ASSEMBLY_PACKAGING','PAINTING','CARPENTRY','RECEIVED'])[1+(i-1)%6]
FROM generate_series(1,12) AS x(i) ON CONFLICT DO NOTHING;
INSERT INTO production.work_orders(wo_id,order_line_id,product_id,wo_type,status)
SELECT 9800+i,9800+i,9801+(i-1)%4,'CUSTOMER',
 CASE WHEN i<=2 THEN 'COMPLETED' WHEN i<=8 THEN 'IN_PROGRESS' ELSE 'OPEN' END
FROM generate_series(1,12) AS x(i) ON CONFLICT DO NOTHING;
INSERT INTO sales.order_line_service_routing(routing_id,order_line_id,work_station_id,sequence_no,estimated_hours,status)
SELECT 9850+(i-1)*4+j,9800+i,9800+j,j,(0.5+j*0.25)*(4+i),
 CASE WHEN i<=2 THEN 'DONE' WHEN j=1 AND i<=8 THEN 'IN_PROGRESS' ELSE 'QUEUED' END
FROM generate_series(1,12) AS x(i) CROSS JOIN generate_series(1,4) AS y(j) ON CONFLICT DO NOTHING;
COMMIT;
