package com.ifpr.backend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.ifpr.backend.exception.NaoAutenticadoException;
import com.ifpr.backend.service.TokenService;

class TokenServiceTest {

    private static final String SEGREDO = "segredo-de-teste-com-mais-de-trinta-e-dois-caracteres-123456";

    private final TokenService service = new TokenService(SEGREDO, 3600);

    @Test
    @DisplayName("Token gerado deve ser validado e devolver o id do usuário")
    void deveGerarEValidarToken() {
        String token = service.gerarToken(42L);
        assertEquals(42L, service.validar(token));
    }

    @Test
    @DisplayName("Token no formato antigo (token_bearer_id_x) deve ser recusado")
    void deveRecusarTokenForjadoNoFormatoAntigo() {
        assertThrows(NaoAutenticadoException.class, () -> service.validar("token_bearer_1_qualquercoisa"));
    }

    @Test
    @DisplayName("Alterar o id dentro do token invalida a assinatura")
    void deveRecusarTokenAdulterado() {
        String[] partes = service.gerarToken(2L).split("\\.");
        String payloadDeOutroUsuario = java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(
                "{\"sub\":\"1\",\"iat\":1,\"exp\":9999999999}".getBytes(java.nio.charset.StandardCharsets.UTF_8));
        String forjado = partes[0] + "." + payloadDeOutroUsuario + "." + partes[2];
        assertThrows(NaoAutenticadoException.class, () -> service.validar(forjado));
    }

    @Test
    @DisplayName("Token assinado com outro segredo deve ser recusado")
    void deveRecusarTokenDeOutroSegredo() {
        TokenService outro = new TokenService("outro-segredo-diferente-com-mais-de-32-caracteres!!", 3600);
        assertThrows(NaoAutenticadoException.class, () -> service.validar(outro.gerarToken(1L)));
    }

    @Test
    @DisplayName("Token expirado deve ser recusado")
    void deveRecusarTokenExpirado() {
        TokenService curto = new TokenService(SEGREDO, -10);
        assertThrows(NaoAutenticadoException.class, () -> service.validar(curto.gerarToken(1L)));
    }

    @Test
    @DisplayName("Segredo curto deve impedir a inicialização")
    void deveExigirSegredoForte() {
        assertThrows(IllegalStateException.class, () -> new TokenService("curto", 3600));
    }
}
