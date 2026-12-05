export const BIG_O_ITEMS = [
  {
    notation: "O(1)",
    name: "Constant",
    color: "bg-[#4ADE80]",
    example: "HashMap lookup by key or reading arr[i] by index.",
  },
  {
    notation: "O(log n)",
    name: "Logarithmic",
    color: "bg-[#38BDF8]",
    example: "Binary search in a sorted array (halves search space each step).",
  },
  {
    notation: "O(n)",
    name: "Linear",
    color: "bg-[#FFE600]",
    example: "Single pass through an array to find the max value.",
  },
  {
    notation: "O(n log n)",
    name: "Linearithmic",
    color: "bg-[#C084FC]",
    example: "Merge Sort or Timsort on a general array.",
  },
  {
    notation: "O(n²)",
    name: "Quadratic",
    color: "bg-[#FF6B9D]",
    example: "Nested loops comparing every pair in a list (e.g. Bubble Sort).",
  },
  {
    notation: "O(2ⁿ)",
    name: "Exponential",
    color: "bg-[#FF6B9D]",
    example: "Naive recursive Fibonacci or enumerating all subsets of a set.",
  },
];

export const ALGORITHM_TABLE = [
  {
    name: "Bubble Sort",
    average: "O(n²)",
    worst: "O(n²)",
    note: "In-place, stable; O(n) best case only if early-exit flag is used on sorted input.",
  },
  {
    name: "Selection Sort",
    average: "O(n²)",
    worst: "O(n²)",
    note: "In-place, unstable; always performs n(n-1)/2 comparisons.",
  },
  {
    name: "Insertion Sort",
    average: "O(n²)",
    worst: "O(n²)",
    note: "In-place, stable; fast on small or nearly sorted arrays (O(n) best case).",
  },
  {
    name: "Merge Sort",
    average: "O(n log n)",
    worst: "O(n log n)",
    note: "Stable divide-and-conquer; requires O(n) auxiliary space for arrays.",
  },
  {
    name: "Quick Sort",
    average: "O(n log n)",
    worst: "O(n²)",
    note: "In-place average; O(n²) worst case occurs with bad pivot choices on already-sorted data.",
  },
  {
    name: "Binary Search",
    average: "O(log n)",
    worst: "O(log n)",
    note: "Requires input data to be sorted and random-access.",
  },
  {
    name: "BFS",
    average: "O(V + E)",
    worst: "O(V + E)",
    note: "Finds shortest path in unweighted graphs; uses O(V) queue memory.",
  },
  {
    name: "DFS",
    average: "O(V + E)",
    worst: "O(V + E)",
    note: "Explores depth-first via recursion/stack; useful for cycle detection & topological sort.",
  },
];

export const NETWORKING_CARDS = [
  {
    title: "IPv4 vs IPv6",
    items: [
      "IPv4: 32-bit address (4 octets, e.g. 192.168.1.10), ~4.3B addresses.",
      "IPv6: 128-bit hex address (8 groups, e.g. 2001:db8::1), built-in SLAAC & massive address space.",
    ],
  },
  {
    title: "CIDR & Subnetting",
    items: [
      "/24 = 255.255.255.0 -> 2^(32-24) - 2 = 254 usable hosts.",
      "/26 = 255.255.255.192 -> 2^(32-26) - 2 = 62 usable hosts.",
      "/30 = 255.255.255.252 -> 2 usable hosts (point-to-point links).",
      "Formula: Usable hosts = 2^(32 - prefix) - 2 (network & broadcast).",
    ],
  },
  {
    title: "TCP vs UDP",
    items: [
      "TCP: Connection-oriented (3-way handshake), ordered, reliable retransmission (HTTP, SSH, PostgreSQL).",
      "UDP: Connectionless, low-overhead datagrams, no built-in delivery guarantee (DNS, WebRTC media, QUIC).",
    ],
  },
  {
    title: "DNS, HTTP & HTTPS",
    items: [
      "DNS: Resolves domain names to IPs (A, AAAA, CNAME, MX, TXT records) over UDP/TCP 53.",
      "HTTP: Plaintext application protocol (port 80).",
      "HTTPS: HTTP over TLS (port 443) providing confidentiality, integrity, and server identity.",
    ],
  },
];

export const COMMON_PORTS = [
  { port: "22", proto: "TCP", service: "SSH" },
  { port: "53", proto: "UDP/TCP", service: "DNS" },
  { port: "80", proto: "TCP", service: "HTTP" },
  { port: "443", proto: "TCP/UDP", service: "HTTPS / QUIC" },
  { port: "3478", proto: "UDP/TCP", service: "STUN / TURN" },
  { port: "5432", proto: "TCP", service: "PostgreSQL" },
  { port: "6379", proto: "TCP", service: "Redis" },
  { port: "8000", proto: "TCP", service: "FastAPI / Dev API" },
];

export const LINUX_NET_COMMANDS = [
  { cmd: "ip addr show", desc: "Show network interfaces and assigned IPs" },
  { cmd: "ss -tulnp", desc: "List listening TCP/UDP sockets and owning PIDs" },
  { cmd: "ping -c 4 1.1.1.1", desc: "Test ICMP reachability and round-trip latency" },
  { cmd: "dig +short example.com", desc: "Query DNS records cleanly" },
  { cmd: "curl -I https://example.com", desc: "Inspect HTTP response headers" },
  { cmd: "traceroute example.com", desc: "Trace network hops to destination" },
];
