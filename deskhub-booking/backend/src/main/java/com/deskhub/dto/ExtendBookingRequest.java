package com.deskhub.dto;

import com.fasterxml.jackson.databind.JsonNode;

/**
 * extraDays is kept as raw JSON: only a JSON integer is accepted, so 2.5 and "3"
 * are rejected instead of being silently coerced by Jackson.
 */
public class ExtendBookingRequest {
  private JsonNode extraDays;

  /** The whole number sent by the client, or null when it is missing or not a JSON integer. */
  public Integer getExtraDays() {
    if (extraDays == null || !extraDays.isIntegralNumber() || !extraDays.canConvertToInt()) {
      return null;
    }
    return extraDays.intValue();
  }

  public void setExtraDays(JsonNode extraDays) {
    this.extraDays = extraDays;
  }
}
