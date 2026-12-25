import WebSocket from "ws";

const WS_URL = "ws://localhost:4000/ws";
const MATCH_ID = "demo";
const NUM_CLIENTS = 50;
const TEST_DURATION_MS = 15000; // 15 seconds

interface TestResult {
  clientId: number;
  connected: boolean;
  ballsReceived: number;
  lastSeq: number;
  sequencesIncreasing: boolean;
  errors: string[];
}

async function runLoadTest() {
  console.log(`Starting WebSocket load test with ${NUM_CLIENTS} clients...`);
  console.log(`Test duration: ${TEST_DURATION_MS}ms`);

  // Get admin token first
  const loginRes = await fetch("http://localhost:4000/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "admin@krikbuzz.com",
      password: "admin123",
    }),
  });
  const loginData = await loginRes.json();

  if (!loginData.token) {
    console.error("Failed to get admin token");
    process.exit(1);
  }

  const token = loginData.token;
  const clients: { ws: WebSocket; result: TestResult }[] = [];

  // Create all clients
  for (let i = 0; i < NUM_CLIENTS; i++) {
    const result: TestResult = {
      clientId: i,
      connected: false,
      ballsReceived: 0,
      lastSeq: 0,
      sequencesIncreasing: true,
      errors: [],
    };

    const ws = new WebSocket(
      `${WS_URL}?matchId=${MATCH_ID}&since=0&token=${token}`
    );

    ws.on("open", () => {
      result.connected = true;
      console.log(`Client ${i} connected`);
    });

    ws.on("message", (data) => {
      try {
        const msg = JSON.parse(data.toString());
        if (msg.type === "ball") {
          result.ballsReceived++;
          const seq = msg.seq;
          if (seq <= result.lastSeq && result.lastSeq > 0) {
            result.sequencesIncreasing = false;
            result.errors.push(
              `Sequence not increasing: ${result.lastSeq} -> ${seq}`
            );
          }
          result.lastSeq = seq;
        }
      } catch (e) {
        result.errors.push(`Parse error: ${e}`);
      }
    });

    ws.on("error", (err) => {
      result.errors.push(`WebSocket error: ${err.message}`);
    });

    ws.on("close", () => {
      console.log(`Client ${i} disconnected`);
    });

    clients.push({ ws, result });
  }

  // Wait for all to connect
  await new Promise((resolve) => setTimeout(resolve, 2000));

  // Wait for test duration
  console.log("Running test...");
  await new Promise((resolve) => setTimeout(resolve, TEST_DURATION_MS));

  // Close all connections
  console.log("Closing connections...");
  clients.forEach(({ ws }) => ws.close());

  // Wait for cleanup
  await new Promise((resolve) => setTimeout(resolve, 1000));

  // Report results
  console.log("\n=== Test Results ===");
  const connected = clients.filter(({ result }) => result.connected).length;
  const seqErrors = clients.filter(({ result }) => !result.sequencesIncreasing).length;
  const anyErrors = clients.filter(({ result }) => result.errors.length > 0).length;
  const totalBalls = clients.reduce((sum, { result }) => sum + result.ballsReceived, 0);

  console.log(`Connected: ${connected}/${NUM_CLIENTS}`);
  console.log(`Total balls received: ${totalBalls}`);
  console.log(`Average balls per client: ${(totalBalls / NUM_CLIENTS).toFixed(1)}`);
  console.log(`Sequence errors: ${seqErrors}`);
  console.log(`Clients with errors: ${anyErrors}`);

  if (anyErrors > 0) {
    console.log("\nErrors:");
    clients.forEach(({ result }) => {
      if (result.errors.length > 0) {
        console.log(`Client ${result.clientId}:`, result.errors);
      }
    });
  }

  if (connected === NUM_CLIENTS && seqErrors === 0 && anyErrors === 0) {
    console.log("\n✅ LOAD TEST PASSED");
    process.exit(0);
  } else {
    console.log("\n❌ LOAD TEST FAILED");
    process.exit(1);
  }
}

runLoadTest().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
