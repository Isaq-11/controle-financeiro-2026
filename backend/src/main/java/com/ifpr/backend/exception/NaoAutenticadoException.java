package com.ifpr.backend.exception;

/** Credencial ausente, inválida ou expirada. Mapeada para HTTP 401 no GlobalExceptionHandler. */
public class NaoAutenticadoException extends RuntimeException {
    public NaoAutenticadoException(String message) {
        super(message);
    }
}
