import { Grid3X3, Network, Cpu, Terminal } from "lucide-react";
import {
  BIG_O_ITEMS,
  ALGORITHM_TABLE,
  NETWORKING_CARDS,
  COMMON_PORTS,
  LINUX_NET_COMMANDS,
} from "../utils/matrixData";

export default function MatrixPage() {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="toon-card-paper p-5 sm:p-6 flex items-center gap-3">
        <span className="bg-[#C084FC] border-2 border-[#18181B] rounded-xl p-2 shadow-[2px_2px_0px_#18181B]">
          <Grid3X3 className="w-5 h-5" />
        </span>
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">MATRIX</h1>
          <p className="text-xs sm:text-sm text-[#18181B]/75">
            Big-O complexity, algorithms, and networking quick reference
          </p>
        </div>
      </div>

      {/* A. Big-O Complexity */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Cpu className="w-5 h-5" />
          <h2 className="text-xl font-bold">Big-O Complexity</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {BIG_O_ITEMS.map((item) => (
            <div key={item.notation} className="toon-card p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`font-mono-code font-bold text-base px-2.5 py-0.5 border-2 border-[#18181B] rounded-lg ${item.color}`}
                >
                  {item.notation}
                </span>
                <span className="text-sm font-bold">{item.name}</span>
              </div>
              <p className="text-xs sm:text-sm text-[#18181B]/80">{item.example}</p>
            </div>
          ))}
        </div>
      </section>

      {/* B. Algorithm Comparison */}
      <section className="space-y-3">
        <h2 className="text-xl font-bold">Algorithm Comparison</h2>
        <div className="toon-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#FFE600] border-b-2 border-[#18181B]">
                  <th className="p-3.5 font-bold">Algorithm</th>
                  <th className="p-3.5 font-bold">Average Time</th>
                  <th className="p-3.5 font-bold">Worst Time</th>
                  <th className="p-3.5 font-bold">Assumptions &amp; Notes</th>
                </tr>
              </thead>
              <tbody>
                {ALGORITHM_TABLE.map((row, idx) => (
                  <tr
                    key={row.name}
                    className={`border-b border-[#18181B]/20 last:border-b-0 ${
                      idx % 2 === 1 ? "bg-[#FFF6E5]/60" : "bg-white"
                    }`}
                  >
                    <td className="p-3.5 font-bold whitespace-nowrap">{row.name}</td>
                    <td className="p-3.5 font-mono-code font-bold whitespace-nowrap">
                      {row.average}
                    </td>
                    <td className="p-3.5 font-mono-code font-bold whitespace-nowrap">
                      {row.worst}
                    </td>
                    <td className="p-3.5 text-xs sm:text-sm text-[#18181B]/80">
                      {row.note}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* C. Networking Reference */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Network className="w-5 h-5" />
          <h2 className="text-xl font-bold">Networking Reference</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {NETWORKING_CARDS.map((card) => (
            <div key={card.title} className="toon-card p-5 space-y-2.5">
              <h3 className="text-lg font-bold">{card.title}</h3>
              <ul className="space-y-1.5 text-xs sm:text-sm text-[#18181B]/85 list-disc pl-4">
                {card.items.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Common Ports */}
          <div className="toon-card overflow-hidden">
            <div className="bg-[#38BDF8] border-b-2 border-[#18181B] px-4 py-2.5 font-bold text-sm">
              Common Network Ports
            </div>
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b-2 border-[#18181B] bg-[#FFF6E5]">
                  <th className="p-2.5">Port</th>
                  <th className="p-2.5">Protocol</th>
                  <th className="p-2.5">Service</th>
                </tr>
              </thead>
              <tbody>
                {COMMON_PORTS.map((p) => (
                  <tr key={p.port} className="border-b border-[#18181B]/15 last:border-b-0">
                    <td className="p-2.5 font-mono-code font-bold">{p.port}</td>
                    <td className="p-2.5 font-mono-code">{p.proto}</td>
                    <td className="p-2.5 font-semibold">{p.service}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Linux Networking Commands */}
          <div className="toon-card overflow-hidden">
            <div className="bg-[#4ADE80] border-b-2 border-[#18181B] px-4 py-2.5 font-bold text-sm flex items-center gap-2">
              <Terminal className="w-4 h-4" />
              Basic Linux Networking Commands
            </div>
            <div className="divide-y divide-[#18181B]/15">
              {LINUX_NET_COMMANDS.map((c) => (
                <div key={c.cmd} className="p-3 space-y-1">
                  <div className="font-mono-code text-xs font-bold bg-[#FFF6E5] border border-[#18181B] rounded-md px-2 py-1 inline-block">
                    {c.cmd}
                  </div>
                  <p className="text-xs text-[#18181B]/80">{c.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
