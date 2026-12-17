"use client";

import { HomeSections } from "./home/HomeSections";
import { LabShell } from "./home/LabShell";
import { NeuralHero } from "./home/NeuralHero";

export default function Home() {
  return <LabShell>
    <NeuralHero />
    <HomeSections />
  </LabShell>;
}
