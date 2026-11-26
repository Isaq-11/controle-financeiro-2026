package com.ifpr.backend.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import com.ifpr.backend.exception.NaoAutenticadoException;
import com.ifpr.backend.model.Usuario;
import com.ifpr.backend.service.SessaoService;
import com.ifpr.backend.service.SseNotificacaoService;

@RestController
public class SseController {

    @Autowired
    private SseNotificacaoService sseNotificacaoService;

    @Autowired
    private SessaoService sessaoService;

    /**
     * Stream de eventos em tempo real (SSE). A autenticação é feita SOMENTE pelo
     * cabeçalho
     * Authorization: o token não trafega mais na URL (?token=), onde ficaria
     * registrado em logs,
     * históricos e proxies. O front usa fetch() em vez de EventSource justamente
     * para poder enviar o cabeçalho.
     */
    @GetMapping(path = { "/api/v1/stream", "/stream" }, produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public ResponseEntity<SseEmitter> stream(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {

        Usuario usuario;
        try {
            usuario = sessaoService.usuarioDoHeader(authHeader);
        } catch (NaoAutenticadoException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        return ResponseEntity.ok()
                .header("Cache-Control", "no-cache")
                .header("X-Accel-Buffering", "no") // evita que proxies segurem os eventos em buffer
                .body(sseNotificacaoService.registrar(usuario.getId()));
    }
}
