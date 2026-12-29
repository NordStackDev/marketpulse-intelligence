# Forecasting

Predict the advertised price of an unchanged product at a future observation time before pickup. Persistence takes a chronological series of availability timestamps and prices, returning the latest value available at the cutoff. It returns no estimate without history. This internal baseline has no measured accuracy or customer-facing endpoint.

Next, store ingestion time and feature vintages with each training snapshot. Reject any input unavailable at prediction time, including revised event data and realized weather. Use walk-forward splits by cutoff for 7, 14 and 30 day horizons with adequate lead time. Report sample sizes, MAE, RMSE and interval coverage by product cohort versus persistence. Register dataset, code and model versions and monitor drift. Require authorized booking data before predicting demand. Analyst tools must reuse scoped calculations, cite sources and expose uncertainty. Pricing changes require explicit human approval.
