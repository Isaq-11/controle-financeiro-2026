package com.ifpr.backend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.ifpr.backend.dto.AdicionarMembroDTO;
import com.ifpr.backend.dto.AlterarPapelMembroDTO;
import com.ifpr.backend.exception.BusinessException;
import com.ifpr.backend.model.Carteira;
import com.ifpr.backend.model.CarteiraMembro;
import com.ifpr.backend.model.PapelCarteira;
import com.ifpr.backend.model.Usuario;
import com.ifpr.backend.repository.CarteiraMembroRepository;
import com.ifpr.backend.repository.CarteiraRepository;
import com.ifpr.backend.repository.UsuarioRepository;
import com.ifpr.backend.service.CarteiraService;
import com.ifpr.backend.service.CategoriaService;
import com.ifpr.backend.service.SseNotificacaoService;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;

@ExtendWith(MockitoExtension.class)
class CarteiraMembrosTest {

    @Mock
    private CarteiraRepository carteiraRepository;

    @Mock
    private CarteiraMembroRepository carteiraMembroRepository;

    @Mock
    private UsuarioRepository usuarioRepository;

    @Mock
    private SseNotificacaoService sseNotificacaoService;

    @Mock
    private CategoriaService categoriaService;

    @InjectMocks
    private CarteiraService carteiraService;

    private Usuario dono;
    private Usuario ana;
    private Carteira carteira;
    private CarteiraMembro vinculoDono;
    private CarteiraMembro vinculoAna;

    @BeforeEach
    void setUp() {
        dono = new Usuario();
        dono.setId(1L);
        dono.setName("Jorge");
        dono.setEmail("jorge@teste.com");

        ana = new Usuario();
        ana.setId(2L);
        ana.setName("Ana");
        ana.setEmail("ana@teste.com");

        carteira = new Carteira();
        carteira.setId(10L);
        carteira.setNome("Casa");
        carteira.setDono(dono);

        vinculoDono = new CarteiraMembro();
        vinculoDono.setCarteira(carteira);
        vinculoDono.setUsuario(dono);
        vinculoDono.setPapel(PapelCarteira.DONO);

        vinculoAna = new CarteiraMembro();
        vinculoAna.setCarteira(carteira);
        vinculoAna.setUsuario(ana);
        vinculoAna.setPapel(PapelCarteira.EDITOR);
    }

    private void donoEAnaSaoMembros() {
        when(carteiraMembroRepository.findByCarteiraIdAndUsuarioId(10L, 1L)).thenReturn(Optional.of(vinculoDono));
        when(carteiraMembroRepository.findByCarteiraIdAndUsuarioId(10L, 2L)).thenReturn(Optional.of(vinculoAna));
    }

    @Test
    @DisplayName("Dono muda Editor para Visualizador sem informar e-mail e os membros são notificados")
    void donoAlteraPermissaoLivremente() {
        donoEAnaSaoMembros();
        when(carteiraMembroRepository.save(any(CarteiraMembro.class))).thenAnswer(i -> i.getArgument(0));

        CarteiraMembro resultado = carteiraService.alterarPapelMembro(10L, 2L, PapelCarteira.VISUALIZADOR, dono);

        assertEquals(PapelCarteira.VISUALIZADOR, resultado.getPapel());
        verify(sseNotificacaoService).notificarMembrosCarteira(eq(10L), eq("carteira-alterada"), any());
    }

    @Test
    @DisplayName("Dono pode voltar o membro de Visualizador para Editor")
    void donoPodePromoverParaEditor() {
        vinculoAna.setPapel(PapelCarteira.VISUALIZADOR);
        donoEAnaSaoMembros();
        when(carteiraMembroRepository.save(any(CarteiraMembro.class))).thenAnswer(i -> i.getArgument(0));

        assertEquals(PapelCarteira.EDITOR, carteiraService.alterarPapelMembro(10L, 2L, PapelCarteira.EDITOR, dono).getPapel());
    }

    @Test
    @DisplayName("Escolher a mesma permissão não grava nem notifica")
    void mesmaPermissaoNaoFazNada() {
        donoEAnaSaoMembros();

        CarteiraMembro resultado = carteiraService.alterarPapelMembro(10L, 2L, PapelCarteira.EDITOR, dono);

        assertSame(vinculoAna, resultado);
        verify(carteiraMembroRepository, never()).save(any());
        verify(sseNotificacaoService, never()).notificarMembrosCarteira(any(), any(), any());
    }

    @Test
    @DisplayName("Só o dono pode alterar permissões")
    void membroComumNaoAlteraPermissao() {
        when(carteiraMembroRepository.findByCarteiraIdAndUsuarioId(10L, 2L)).thenReturn(Optional.of(vinculoAna));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> carteiraService.alterarPapelMembro(10L, 2L, PapelCarteira.VISUALIZADOR, ana));

        assertTrue(ex.getMessage().contains("apenas o DONO"));
        verify(carteiraMembroRepository, never()).save(any());
    }

    @Test
    @DisplayName("A permissão do dono não pode ser alterada (a carteira nunca fica sem dono)")
    void naoAlteraPermissaoDoDono() {
        when(carteiraMembroRepository.findByCarteiraIdAndUsuarioId(10L, 1L)).thenReturn(Optional.of(vinculoDono));

        assertThrows(BusinessException.class,
                () -> carteiraService.alterarPapelMembro(10L, 1L, PapelCarteira.EDITOR, dono));
        verify(carteiraMembroRepository, never()).save(any());
    }

    @Test
    @DisplayName("Não é possível criar um segundo dono por esta rota")
    void naoPromoveMembroADono() {
        when(carteiraMembroRepository.findByCarteiraIdAndUsuarioId(10L, 1L)).thenReturn(Optional.of(vinculoDono));

        assertThrows(BusinessException.class,
                () -> carteiraService.alterarPapelMembro(10L, 2L, PapelCarteira.DONO, dono));
        verify(carteiraMembroRepository, never()).save(any());
    }

    @Test
    @DisplayName("O dono não pode ser removido da própria carteira")
    void naoRemoveODono() {
        when(carteiraMembroRepository.findByCarteiraIdAndUsuarioId(10L, 1L)).thenReturn(Optional.of(vinculoDono));

        assertThrows(BusinessException.class, () -> carteiraService.removerMembro(10L, 1L, dono));
        verify(carteiraMembroRepository, never()).delete(any());
    }

    @Test
    @DisplayName("Dono remove um membro comum normalmente")
    void donoRemoveMembro() {
        donoEAnaSaoMembros();

        carteiraService.removerMembro(10L, 2L, dono);

        verify(carteiraMembroRepository).delete(vinculoAna);
        verify(sseNotificacaoService).notificarUsuario(eq(2L), eq("carteira-alterada"), any());
    }

    @Test
    @DisplayName("Convidar por e-mail alguém que já é membro continua sendo recusado, com orientação")
    void conviteDeMembroExistenteEhRecusado() {
        when(carteiraMembroRepository.findByCarteiraIdAndUsuarioId(10L, 1L)).thenReturn(Optional.of(vinculoDono));
        when(usuarioRepository.findByEmail("ana@teste.com")).thenReturn(Optional.of(ana));
        when(carteiraMembroRepository.existsByCarteiraIdAndUsuarioId(10L, 2L)).thenReturn(true);

        BusinessException ex = assertThrows(BusinessException.class,
                () -> carteiraService.adicionarMembro(10L, "ana@teste.com", PapelCarteira.EDITOR, dono));

        assertTrue(ex.getMessage().contains("lista de membros"));
    }

    @Test
    @DisplayName("Convite novo funciona, mas nunca como DONO")
    void conviteNovoNaoPodeSerDono() {
        when(carteiraMembroRepository.findByCarteiraIdAndUsuarioId(10L, 1L)).thenReturn(Optional.of(vinculoDono));

        assertThrows(BusinessException.class,
                () -> carteiraService.adicionarMembro(10L, "ana@teste.com", PapelCarteira.DONO, dono));
        verify(carteiraMembroRepository, never()).save(any());
    }

    @Test
    @DisplayName("Mudar permissão exige só a permissão; convidar exige e-mail")
    void corpoDaRequisicaoDeAlterarPermissaoNaoExigeEmail() {
        Validator validador = Validation.buildDefaultValidatorFactory().getValidator();

        AlterarPapelMembroDTO alterar = new AlterarPapelMembroDTO();
        alterar.setRole(PapelCarteira.VISUALIZADOR);
        assertTrue(validador.validate(alterar).isEmpty(), "alterar permissão não deve pedir e-mail");

        AlterarPapelMembroDTO semPermissao = new AlterarPapelMembroDTO();
        assertEquals(1, validador.validate(semPermissao).size());

        AdicionarMembroDTO convite = new AdicionarMembroDTO();
        convite.setRole(PapelCarteira.EDITOR);
        Set<ConstraintViolation<AdicionarMembroDTO>> erros = validador.validate(convite);
        assertEquals(1, erros.size(), "convidar sem e-mail deve continuar inválido");
    }
}
