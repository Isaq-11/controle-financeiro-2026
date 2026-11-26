package com.ifpr.backend.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.ifpr.backend.exception.NaoAutenticadoException;

/**
 * Emissão e validação de tokens de acesso no formato JWT (HS256), usando apenas
 * a JDK.
 *
 * Antes, o token era "token_bearer_{id}_{uuid}" e o servidor só lia o {id}:
 * qualquer pessoa podia
 * fabricar um token e se passar por outro usuário (OWASP A07 - Identification
 * and Authentication Failures).
 * Agora o token carrega o id do usuário e a data de expiração, assinados com um
 * segredo que só o
 * servidor conhece (jwt.secret / JWT_SECRET). Se o conteúdo for alterado, a
 * assinatura deixa de bater.
 */
@Component
public class TokenService {

    private static final Base64.Encoder BASE64_URL = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder BASE64_URL_DECODER = Base64.getUrlDecoder();
    private static final String CABECALHO = BASE64_URL.encodeToString(
            "{\"alg\":\"HS256\",\"typ\":\"JWT\"}".getBytes(StandardCharsets.UTF_8));
    private static final Pattern SUB = Pattern.compile("\"sub\":\"(\\d+)\"");
    private static final Pattern EXP = Pattern.compile("\"exp\":(\\d+)");

    private final SecretKeySpec chave;
    private final long expiracaoSegundos;

    public TokenService(
            @Value("${jwt.secret:}") String segredo,
            @Value("${jwt.expiration-seconds:28800}") long expiracaoSegundos) {
        if (segredo == null || segredo.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException(
                    "Defina jwt.secret (variável JWT_SECRET) com pelo menos 32 caracteres para assinar os tokens.");
        }
        this.chave = new SecretKeySpec(segredo.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        this.expiracaoSegundos = expiracaoSegundos;
    }

    public long getExpiracaoSegundos() {
        return expiracaoSegundos;
    }

    public String gerarToken(Long usuarioId) {
        long agora = Instant.now().getEpochSecond();
        String json = "{\"sub\":\"" + usuarioId + "\",\"iat\":" + agora + ",\"exp\":" + (agora + expiracaoSegundos)
                + "}";
        String conteudo = CABECALHO + "." + BASE64_URL.encodeToString(json.getBytes(StandardCharsets.UTF_8));
        return conteudo + "." + assinar(conteudo);
    }

    /**
     * Valida assinatura e validade. Retorna o id do usuário ou lança
     * NaoAutenticadoException.
     */
    public Long validar(String token) {
        try {
            if (token == null) {
                throw new NaoAutenticadoException("Sessão inválida ou token expirado.");
            }
            String[] partes = token.split("\\.", -1);
            if (partes.length != 3 || partes[2].isEmpty()) {
                throw new NaoAutenticadoException("Sessão inválida ou token expirado.");
            }
            // Comparação em tempo constante da assinatura
            byte[] esperado = assinar(partes[0] + "." + partes[1]).getBytes(StandardCharsets.UTF_8);
            byte[] recebido = partes[2].getBytes(StandardCharsets.UTF_8);
            if (!MessageDigest.isEqual(esperado, recebido) || !CABECALHO.equals(partes[0])) {
                throw new NaoAutenticadoException("Sessão inválida ou token expirado.");
            }
            String payload = new String(BASE64_URL_DECODER.decode(partes[1]), StandardCharsets.UTF_8);
            Matcher exp = EXP.matcher(payload);
            Matcher sub = SUB.matcher(payload);
            if (!exp.find() || !sub.find() || Long.parseLong(exp.group(1)) <= Instant.now().getEpochSecond()) {
                throw new NaoAutenticadoException("Sessão inválida ou token expirado.");
            }
            return Long.parseLong(sub.group(1));
        } catch (NaoAutenticadoException e) {
            throw e;
        } catch (Exception e) {
            throw new NaoAutenticadoException("Sessão inválida ou token expirado.");
        }
    }

    private String assinar(String conteudo) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(chave);
            return BASE64_URL.encodeToString(mac.doFinal(conteudo.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("Falha ao assinar o token.", e);
        }
    }
}
