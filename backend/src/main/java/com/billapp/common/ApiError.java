package com.billapp.common;

import lombok.Builder;
import lombok.Data;

import java.time.Instant;
import java.util.Map;

@Data
@Builder
public class ApiError {
    private Instant timestamp;
    private int status;
    private String message;
    private Map<String, String> fieldErrors;
}
