import { track } from "../../lib/analytics";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs";
import ShapesPanel from "./ShapesPanel";
import CollectionPanel from "./CollectionPanel";

/** The Fractions simulator: build 1/2, 1/3, 2/3, 1/4 and 3/4 out of shapes and collections. */
export default function FractionsPage() {
  return (
    <Tabs defaultValue="shapes" className="w-full flex-1" onValueChange={(v) => track("fractions_tab", { tab: String(v) })}>
      <TabsList variant="line">
        <TabsTrigger value="shapes">Shapes</TabsTrigger>
        <TabsTrigger value="collection">Collection</TabsTrigger>
      </TabsList>
      <TabsContent value="shapes">
        <ShapesPanel />
      </TabsContent>
      <TabsContent value="collection">
        <CollectionPanel />
      </TabsContent>
    </Tabs>
  );
}
