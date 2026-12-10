ALTER TABLE "UserPreference"
ALTER COLUMN "transportation" DROP DEFAULT;

ALTER TABLE "UserPreference"
ALTER COLUMN "transportation" TYPE TEXT[]
USING CASE
    WHEN "transportation" IS NULL OR btrim("transportation") = ''
        THEN ARRAY[]::TEXT[]
    WHEN ltrim("transportation") LIKE '{%'
        THEN "transportation"::TEXT[]
    WHEN "transportation" LIKE '%,%'
        THEN regexp_split_to_array(btrim("transportation"), '\s*,\s*')
    ELSE ARRAY["transportation"]::TEXT[]
END;

ALTER TABLE "UserPreference"
ALTER COLUMN "transportation" SET DEFAULT ARRAY[]::TEXT[];
