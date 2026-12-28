import React from "react";
import { EmptyState } from "@/components/EmptyState";
import { ScreenContainer } from "@/components/ScreenContainer";

export default function PantryScreen() {
  return (
    <ScreenContainer
      title="Despensa"
      subtitle="Alimentos disponibles, cantidades, vencimientos opcionales y alertas de stock bajo."
    >
      <EmptyState
        icon="package"
        title="Aún no has cargado tu despensa"
        description="Registra tus ingredientes con cantidad, unidad y fecha de vencimiento opcional. Los productos por agotarse o vencer aparecerán priorizados arriba."
        hint="CRUD local + sincronización offline-first programados para los Sprints 3 y 5."
      />
    </ScreenContainer>
  );
}
