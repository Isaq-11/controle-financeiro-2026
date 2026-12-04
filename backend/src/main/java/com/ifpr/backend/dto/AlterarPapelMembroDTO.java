package com.ifpr.backend.dto;

import com.ifpr.backend.model.PapelCarteira;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

/**
 * Corpo do PATCH /wallets/{id}/members/{userId}: só a nova permissão.
 *
 * Antes este endpoint reutilizava o AdicionarMembroDTO, que exige e-mail. Por isso a API respondia
 * "O e-mail do membro é obrigatório" ao tentar mudar a permissão de quem já é membro.
 */
@Data
public class AlterarPapelMembroDTO {

    @NotNull(message = "A permissão é obrigatória (EDITOR ou VISUALIZADOR)")
    private PapelCarteira role;

    public PapelCarteira getRole() {
        return role;
    }

    public void setRole(PapelCarteira role) {
        this.role = role;
    }
}
