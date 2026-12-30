/**
 * 이진 힙 우선순위 큐. 값이 작은 노드가 먼저 나온다.
 * 노드가 힙의 어디에 있는지 적어 두어, 더 짧은 길을 찾으면 그 자리에서 값을 줄인다(decrease-key).
 * 같은 노드가 두 번 들어가지 않으므로 크기가 곧 탐색 대기열의 크기다.
 */
export class Heap {
  size = 0;
  private readonly nodes: Int32Array;
  private readonly keys: Float64Array;
  private readonly ties: Float64Array;
  private readonly place: Int32Array;

  constructor(capacity: number) {
    this.nodes = new Int32Array(capacity);
    this.keys = new Float64Array(capacity);
    this.ties = new Float64Array(capacity);
    this.place = new Int32Array(capacity).fill(-1);
  }

  /** 새로 넣거나, 이미 있으면 값을 바꾸고 제자리로 올린다. */
  push(node: number, key: number, tie = 0) {
    let at = this.place[node];
    if (at < 0) at = this.size++;
    this.rise(at, node, key, tie);
  }

  pop() {
    const top = this.nodes[0];
    this.place[top] = -1;
    this.size--;
    if (this.size > 0) this.sink(this.nodes[this.size], this.keys[this.size], this.ties[this.size]);
    return top;
  }

  private put(at: number, node: number, key: number, tie: number) {
    this.nodes[at] = node;
    this.keys[at] = key;
    this.ties[at] = tie;
    this.place[node] = at;
  }

  private rise(at: number, node: number, key: number, tie: number) {
    while (at > 0) {
      const up = (at - 1) >> 1;
      if (this.keys[up] < key || (this.keys[up] === key && this.ties[up] <= tie)) break;
      this.put(at, this.nodes[up], this.keys[up], this.ties[up]);
      at = up;
    }
    this.put(at, node, key, tie);
  }

  private sink(node: number, key: number, tie: number) {
    let at = 0;
    for (;;) {
      let down = at * 2 + 1;
      if (down >= this.size) break;
      const right = down + 1;
      if (right < this.size && (this.keys[right] < this.keys[down] || (this.keys[right] === this.keys[down] && this.ties[right] < this.ties[down]))) down = right;
      if (key < this.keys[down] || (key === this.keys[down] && tie <= this.ties[down])) break;
      this.put(at, this.nodes[down], this.keys[down], this.ties[down]);
      at = down;
    }
    this.put(at, node, key, tie);
  }
}
