package com.deskhub.dto;

import com.fasterxml.jackson.databind.JsonNode;

/**
 * cardReturned is kept as raw JSON so only a real JSON boolean is accepted:
 * missing, null, "abc", "true", 1 or 0 are all rejected.
 */
public class CheckoutRequest {
  private JsonNode cardReturned;

  /** The boolean sent by the client, or null when it is missing or not a JSON boolean. */
  public Boolean getCardReturned() {
    if (cardReturned == null || !cardReturned.isBoolean()) {
      return null;
    }
    return cardReturned.booleanValue();
  }

  public void setCardReturned(JsonNode cardReturned) {
    this.cardReturned = cardReturned;
  }
}
