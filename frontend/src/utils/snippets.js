export const CODE_CATEGORIES = [
  "ALL STUFF",
  "PYTHON",
  "SQL",
  "C++ / DSA",
  "JAVA",
  "LINUX",
];

export const CODE_SNIPPETS = [
  {
    id: "py-pandas-clean",
    category: "PYTHON",
    language: "Python",
    title: "Pandas Data Cleaning",
    description: "Strip whitespace, normalize column names, and cast numeric types safely.",
    tags: ["pandas", "cleaning", "dataframe"],
    code: `import pandas as pd

df.columns = df.columns.str.strip().str.lower().str.replace(" ", "_")
for col in df.select_dtypes(include="object").columns:
    df[col] = df[col].str.strip()
df["amount"] = pd.to_numeric(df["amount"], errors="coerce")`,
  },
  {
    id: "py-missing-values",
    category: "PYTHON",
    language: "Python",
    title: "Handling Missing Values",
    description: "Drop rows missing critical IDs and impute numeric/categorical columns.",
    tags: ["pandas", "null", "fillna", "dropna"],
    code: `df = df.dropna(subset=["user_id"])
df["score"] = df["score"].fillna(df["score"].median())
df["country"] = df["country"].fillna("UNKNOWN")
missing_summary = df.isna().sum()`,
  },
  {
    id: "py-remove-dups",
    category: "PYTHON",
    language: "Python",
    title: "Removing Duplicates",
    description: "Keep the latest record per key after sorting by timestamp.",
    tags: ["pandas", "dedupe", "drop_duplicates"],
    code: `df = (
    df.sort_values("updated_at")
      .drop_duplicates(subset=["email"], keep="last")
      .reset_index(drop=True)
)`,
  },
  {
    id: "py-df-filter",
    category: "PYTHON",
    language: "Python",
    title: "DataFrame Filtering",
    description: "Combine boolean masks and .isin() queries cleanly.",
    tags: ["pandas", "filter", "query"],
    code: `active_high = df[
    (df["status"] == "active") &
    (df["plan"].isin(["pro", "enterprise"])) &
    (df["mrr"] >= 100)
][["user_id", "email", "mrr"]]`,
  },
  {
    id: "sql-dense-rank",
    category: "SQL",
    language: "SQL",
    title: "Dense Rank Top-N Per Group",
    description: "Rank salaries per department without gaps in ranking numbers.",
    tags: ["sql", "window", "dense_rank"],
    code: `WITH ranked AS (
  SELECT
    department_id,
    employee_name,
    salary,
    DENSE_RANK() OVER (
      PARTITION BY department_id
      ORDER BY salary DESC
    ) AS rnk
  FROM employees
)
SELECT department_id, employee_name, salary
FROM ranked
WHERE rnk <= 3;`,
  },
  {
    id: "sql-joins",
    category: "SQL",
    language: "SQL",
    title: "Inner & Left Joins",
    description: "Fetch all users and their latest order count, including zero-order users.",
    tags: ["sql", "join", "left join"],
    code: `SELECT
  u.id,
  u.email,
  COUNT(o.id) AS total_orders
FROM users u
LEFT JOIN orders o
  ON o.user_id = u.id
  AND o.status = 'completed'
GROUP BY u.id, u.email;`,
  },
  {
    id: "sql-group-by",
    category: "SQL",
    language: "SQL",
    title: "Group By & Having",
    description: "Aggregate revenue by month and filter out low-volume cohorts.",
    tags: ["sql", "group by", "having"],
    code: `SELECT
  DATE_TRUNC('month', created_at) AS month,
  COUNT(*) AS tx_count,
  SUM(amount) AS revenue
FROM payments
GROUP BY 1
HAVING SUM(amount) > 5000
ORDER BY month DESC;`,
  },
  {
    id: "sql-window-running",
    category: "SQL",
    language: "SQL",
    title: "Window Running Total",
    description: "Compute cumulative revenue over ordered dates using SUM() OVER.",
    tags: ["sql", "window", "running total"],
    code: `SELECT
  order_date,
  daily_total,
  SUM(daily_total) OVER (
    ORDER BY order_date
    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
  ) AS cumulative_revenue
FROM daily_sales;`,
  },
  {
    id: "cpp-bfs",
    category: "C++ / DSA",
    language: "C++",
    title: "Breadth-First Search (BFS)",
    description: "Level-order graph traversal using an adjacency list and queue.",
    tags: ["bfs", "graph", "queue", "dsa"],
    code: `#include <queue>
#include <vector>
using namespace std;

void bfs(int start, const vector<vector<int>>& adj) {
    vector<bool> vis(adj.size(), false);
    queue<int> q;
    vis[start] = true;
    q.push(start);
    while (!q.empty()) {
        int u = q.front(); q.pop();
        for (int v : adj[u]) {
            if (!vis[v]) {
                vis[v] = true;
                q.push(v);
            }
        }
    }
}`,
  },
  {
    id: "cpp-dfs",
    category: "C++ / DSA",
    language: "C++",
    title: "Depth-First Search (DFS)",
    description: "Recursive graph traversal for connected components and cycle checks.",
    tags: ["dfs", "graph", "recursion"],
    code: `void dfs(int u, const vector<vector<int>>& adj, vector<bool>& vis) {
    vis[u] = true;
    for (int v : adj[u]) {
        if (!vis[v]) {
            dfs(v, adj, vis);
        }
    }
}`,
  },
  {
    id: "cpp-dijkstra",
    category: "C++ / DSA",
    language: "C++",
    title: "Shortest Path (Dijkstra)",
    description: "Single-source shortest paths on non-negative weighted graphs.",
    tags: ["dijkstra", "shortest path", "priority_queue"],
    code: `vector<long long> dijkstra(int src, const vector<vector<pair<int,int>>>& adj) {
    const long long INF = 1e18;
    vector<long long> dist(adj.size(), INF);
    priority_queue<pair<long long,int>, vector<pair<long long,int>>, greater<>> pq;
    dist[src] = 0;
    pq.push({0, src});
    while (!pq.empty()) {
        auto [d, u] = pq.top(); pq.pop();
        if (d > dist[u]) continue;
        for (auto [v, w] : adj[u]) {
            if (dist[u] + w < dist[v]) {
                dist[v] = dist[u] + w;
                pq.push({dist[v], v});
            }
        }
    }
    return dist;
}`,
  },
  {
    id: "cpp-bsearch",
    category: "C++ / DSA",
    language: "C++",
    title: "Binary Search",
    description: "Overflow-safe iterative binary search on a sorted array.",
    tags: ["binary search", "sorted", "log n"],
    code: `int binarySearch(const vector<int>& arr, int target) {
    int lo = 0, hi = (int)arr.size() - 1;
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;
        if (arr[mid] == target) return mid;
        if (arr[mid] < target) lo = mid + 1;
        else hi = mid - 1;
    }
    return -1;
}`,
  },
  {
    id: "java-arraylist",
    category: "JAVA",
    language: "Java",
    title: "ArrayList Common Operations",
    description: "Create, filter, sort, and iterate a dynamic list in Java.",
    tags: ["java", "arraylist", "list"],
    code: `import java.util.*;

List<String> items = new ArrayList<>(List.of("ghost", "lab", "toon"));
items.add("share");
items.removeIf(s -> s.length() < 4);
Collections.sort(items);
items.forEach(System.out::println);`,
  },
  {
    id: "java-hashmap",
    category: "JAVA",
    language: "Java",
    title: "HashMap Frequency Counter",
    description: "Count occurrences cleanly using getOrDefault and merge.",
    tags: ["java", "hashmap", "map"],
    code: `Map<String, Integer> counts = new HashMap<>();
for (String word : words) {
    counts.merge(word, 1, Integer::sum);
}
int freq = counts.getOrDefault("ghost", 0);`,
  },
  {
    id: "java-collections",
    category: "JAVA",
    language: "Java",
    title: "Collections & Streams",
    description: "Group, sort, and collect immutable results with Java Streams.",
    tags: ["java", "collections", "streams"],
    code: `List<Integer> topThree = scores.stream()
    .filter(s -> s >= 50)
    .sorted(Comparator.reverseOrder())
    .limit(3)
    .toList();`,
  },
  {
    id: "linux-common",
    category: "LINUX",
    language: "Bash",
    title: "Common Filesystem & Logs",
    description: "Inspect disk usage, follow logs, and search recursively.",
    tags: ["linux", "grep", "tail", "df"],
    code: `df -h                          # Disk space usage
du -sh * | sort -hr | head -n 10 # Largest items
tail -f /var/log/syslog        # Follow live logs
grep -rn "ERROR" ./logs/       # Recursive search`,
  },
  {
    id: "linux-ports",
    category: "LINUX",
    language: "Bash",
    title: "Port & Socket Inspection",
    description: "Find which process is listening on a TCP/UDP port.",
    tags: ["linux", "ports", "ss", "lsof"],
    code: `ss -tulnp | grep :8000
# or with lsof:
lsof -i :8000`,
  },
  {
    id: "linux-proc",
    category: "LINUX",
    language: "Bash",
    title: "Process Management & Safe Kill",
    description: "Inspect processes and terminate gracefully (SIGTERM before SIGKILL).",
    tags: ["linux", "ps", "kill", "process"],
    code: `ps aux | grep uvicorn
kill -15 <PID>   # Graceful SIGTERM first
# Only if unresponsive:
kill -9 <PID>    # Forceful SIGKILL`,
  },
];
