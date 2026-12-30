import { indexFromCosine } from "./score.ts";
import { dot, type Vector } from "./math.ts";

/**
 * 한 얼굴을 여러 얼굴과 비교하는 기능(모드 B)의 자료 구조. 아직 화면은 없다.
 * 쓸 권리를 확인한 사진과 벡터가 생기기 전까지 자료를 넣지 않는다.
 * 비교는 이용자의 기기에서만 한다. 벡터 묶음을 내려받고 내 벡터는 보내지 않는다.
 */
export interface GalleryPerson {
  id: string;
  name: string;
  /** 필터에 쓰는 분류. 외모나 인종이 아니라 활동 분야만 쓴다. */
  groups: string[];
  /** 사진과 얼굴 특징을 써도 된다는 근거. 비어 있으면 묶음에 넣을 수 없다. */
  permission: {
    source: string;
    license: string;
    /** 얼굴 특징을 뽑아 비교하는 데 동의한 날짜. ISO 8601. */
    consentedAt: string;
    expiresAt?: string;
  };
  /** 결과에 보여 줄 사진. 보여 줄 권리가 없으면 비워 둔다. */
  portrait?: { src: string; credit: string };
}

export interface Gallery {
  /** 벡터를 만든 모델. 다른 모델의 벡터와는 비교할 수 없다. */
  model: string;
  dimensions: number;
  people: GalleryPerson[];
  /** 길이가 1인 벡터를 사람 순서대로 이어 붙인 것. 256차원 1,000명이면 약 1MB다. */
  vectors: Float32Array;
}

export interface GalleryMatch {
  person: GalleryPerson;
  cosine: number;
  index: number;
}

export function searchGallery(
  gallery: Gallery,
  query: Vector,
  { model, limit = 5, group, now = Date.now() }: {
    model: string;
    limit?: number;
    group?: string;
    now?: number;
  },
): GalleryMatch[] {
  const { dimensions, people, vectors } = gallery;
  if (gallery.model !== model || query.length !== dimensions) {
    throw new RangeError("다른 모델이 만든 벡터와는 비교할 수 없습니다");
  }
  if (vectors.length !== people.length * dimensions) {
    throw new RangeError("사람 수와 벡터 수가 다릅니다");
  }
  return people
    .map((person, i) => ({ person, i }))
    .filter(
      ({ person: { groups, permission } }) =>
        (!group || groups.includes(group)) &&
        (!permission.expiresAt || Date.parse(permission.expiresAt) > now),
    )
    .map(({ person, i }) => {
      const cosine = dot(query, vectors.subarray(i * dimensions, (i + 1) * dimensions));
      return { person, cosine, index: indexFromCosine(cosine) };
    })
    .sort((a, b) => b.cosine - a.cosine)
    .slice(0, limit);
}
