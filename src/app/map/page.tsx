import { Metadata } from "next";
import MapExplorerClient from "./MapExplorerClient";

export const metadata: Metadata = {
  title: "Map Explorer | SmartNav Dhaka",
  description:
    "Explore Dhaka with an interactive vector map. Search places, drop pins, and plan your journey across the city.",
};

export default function MapPage() {
  return <MapExplorerClient />;
}
