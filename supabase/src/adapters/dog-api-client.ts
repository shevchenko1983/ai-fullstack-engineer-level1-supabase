export const dogApiClient = {
  async getRandomImageUrl(): Promise<string> {
    const response = await fetch("https://dog.ceo/api/breeds/image/random", {
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error("DOG_API_UNAVAILABLE");

    const result = await response.json() as { status?: string; message?: string };
    if (result.status !== "success" || typeof result.message !== "string") {
      throw new Error("DOG_API_ERROR");
    }

    const imageUrl = new URL(result.message);
    if (imageUrl.protocol !== "https:") throw new Error("DOG_API_INVALID_IMAGE_URL");
    return imageUrl.toString();
  },
};
