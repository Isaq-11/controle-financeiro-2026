package com.ifpr.backend.controller;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.ifpr.backend.model.Usuario;
import com.ifpr.backend.service.SessaoService;
import com.ifpr.backend.service.UsuarioService;

import jakarta.validation.Valid;

/**
 * Operações sobre a PRÓPRIA conta. Antes, estas rotas eram abertas: qualquer
 * pessoa, sem login,
 * podia listar todos os usuários, alterar ou excluir contas de terceiros (OWASP
 * A01 - Broken Access Control).
 * O cadastro de novos usuários é feito exclusivamente em POST /auth/register
 * (que aplica BCrypt).
 */
@RestController
@RequestMapping("/user")
public class UsuarioController {

    @Autowired
    private UsuarioService service;

    @Autowired
    private SessaoService sessaoService;

    // Mantida por compatibilidade, mas devolve apenas o próprio usuário autenticado
    @GetMapping
    public ResponseEntity<List<Usuario>> listAll(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        return ResponseEntity.ok(List.of(sessaoService.usuarioDoHeader(authHeader)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Usuario> findById(
            @PathVariable("id") Long id,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Usuario logado = sessaoService.usuarioDoHeader(authHeader);
        if (!logado.getId().equals(id)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        return ResponseEntity.ok(service.findById(id));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(
            @PathVariable("id") Long id,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Usuario logado = sessaoService.usuarioDoHeader(authHeader);
        if (!logado.getId().equals(id)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        service.delete(id);
        return ResponseEntity.noContent().build();
    }

    @PutMapping
    public ResponseEntity<Usuario> update(
            @RequestBody @Valid Usuario usuario,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Usuario logado = sessaoService.usuarioDoHeader(authHeader);
        if (usuario.getId() == null || !logado.getId().equals(usuario.getId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        return ResponseEntity.ok(service.update(usuario));
    }
}
