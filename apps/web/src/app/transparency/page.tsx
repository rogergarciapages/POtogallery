import { TransparencyView } from "@/components/TransparencyView";
import { INITIAL_TRANSPARENCY_AGGREGATE } from "@/lib/demo-seed";

export const metadata = {
  title: "Transparencia — POtoalbum",
  description:
    "Métricas agregadas y anónimas de almacenamiento en nube, cuotas independientes y pesos de referencia para revenue-ledger.",
};

export default function TransparencyPage() {
  return <TransparencyView aggregate={INITIAL_TRANSPARENCY_AGGREGATE} />;
}
