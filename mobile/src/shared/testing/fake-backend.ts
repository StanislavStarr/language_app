type FakeResponse = { status: number; body?: unknown };
type JsonBody = Record<string, unknown>;
type Handler = (request: { body: JsonBody }) => FakeResponse;

export type FakeBackend = {
  calls: { key: string; body: JsonBody; query: URLSearchParams }[];
  callsTo: (key: string) => JsonBody[];
};

function respond({ status, body }: FakeResponse): Response {
  if (body === undefined) {
    return new Response(null, { status });
  }
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function isJsonBody(value: unknown): value is JsonBody {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function readBody(request: Request): Promise<JsonBody> {
  if (request.headers.get('Content-Type')?.startsWith('multipart/form-data')) {
    return {};
  }
  const text = await request.clone().text();
  const parsed: unknown = text === '' ? {} : JSON.parse(text);
  return isJsonBody(parsed) ? parsed : {};
}

export function installFakeBackend(routes: Record<string, Handler | FakeResponse>): FakeBackend {
  const backend: FakeBackend = {
    calls: [],
    callsTo: (key) => backend.calls.filter((call) => call.key === key).map((call) => call.body),
  };
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const request = new Request(input);
    const key = `${request.method} ${new URL(request.url).pathname}`;
    const body = await readBody(request);
    backend.calls.push({ key, body, query: new URL(request.url).searchParams });
    const route = routes[key];
    if (route === undefined) {
      throw new Error(`unexpected request ${key}`);
    }
    return respond(typeof route === 'function' ? route({ body }) : route);
  });
  return backend;
}
