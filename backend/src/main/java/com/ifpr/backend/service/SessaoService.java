package com.ifpr.backend.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.ifpr.backend.exception.NaoAutenticadoException;
import com.ifpr.backend.model.Usuario;

/**
 * Ponto único para descobrir "quem está chamando" a API a partir do cabeçalho Authorization.
 * Substitui a lógica que estava copiada em cada controller.
 */
@Service
public class SessaoService {

    @Autowired
    private TokenService tokenService;

    @Autowired
    private UsuarioService usuarioService;

    public Usuario usuarioDoHeader(String authHeader) {
        if (authHeader == null || !authHeader.regionMatches(true, 0, "Bearer ", 0, 7)) {
            throw new NaoAutenticadoException("Usuário não autenticado.");
        }
        return usuarioDoToken(authHeader.substring(7).trim());
    }

    public Usuario usuarioDoToken(String token) {
        Long usuarioId = tokenService.validar(token);
        try {
            return usuarioService.findById(usuarioId);
        } catch (RuntimeException e) {
            // Usuário apagado depois da emissão do token
            throw new NaoAutenticadoException("Sessão inválida ou token expirado.");
        }
    }
}
