# Authorized collection

Use a UTF-8 comma-separated file with the exact header in [the test fixture](../backend/tests/sample.csv). Never load this fixture into a real workspace. Use registered competitor, location, return_location and category names. Provide observed_at, pickup and dropoff with explicit timezone offsets. Supply insurance, mileage, cancellation, taxes_included and fees_included. Use true or false for inclusion flags.

COUNTRY defaults to DK, CURRENCY to DKK, RENTAL_DAYS to three elapsed 24-hour days and PICKUP_HORIZON to 30 days after observation. Configure allowed names through reference tables. Available quotes require a nonnegative total with up to two decimals. Leave total empty for unavailable, unknown or failed. The latter two have incomplete quality. A failed collection attempt differs from a confirmed lack of inventory.

CsvProvider streams validated records. Each run commits all observations atomically. Duplicate keys with equal totals and status add nothing. Conflicting rows fail the whole run. The operator sees validation details. The CLI records failures separately. Browser previews and rejected commits create no runs. Successful browser imports store the initiating user. Future licensed providers implement Provider with source-specific authorization, rate limits, retries and audit records.

Use the most recent quote per competitor per UTC day for one exact product. Average, median, bounds and population standard deviation use available totals only. Differences are quote minus selected mean. Volatility is cross-sectional standard deviation divided by mean times 100. Availability is available divided by known available or unavailable offers times 100. Change compares the last two observed means as a percentage of the earlier value. The moving average requires seven observed means. Missing denominators and zero divisors return null. Missing days are not interpolated into the calculations.

## Competitor profiles

Each profile shows the last observed status in the selected window, with its UTC timestamp. A daily close is the last observation on a UTC date. The gap is the competitor's closing price minus the arithmetic mean of the other available closes for the same product and UTC date. Missing peer prices produce a null gap. The range and mean use available daily closes. Percentage change uses the last two available closes in the window and is absent when the latest status is unavailable, the prior close is missing or the divisor is zero. Raw history also includes intraday observations.
