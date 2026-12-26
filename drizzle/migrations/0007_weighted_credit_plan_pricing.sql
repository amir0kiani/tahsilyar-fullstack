-- Final public pricing for weighted-credit plans (values are Rials).
UPDATE subscription_plans SET priceRials = 1890000, durationMonths = 1, title = 'پلاس ماهانه', isActive = 1
WHERE code = 'plus_monthly';
UPDATE subscription_plans SET priceRials = 5090000, durationMonths = 3, title = 'پلاس سه‌ماهه', isActive = 1
WHERE code = 'plus_quarterly';
