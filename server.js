require("dotenv").config();

const express = require("express");
const axios = require("axios");
const cors = require("cors");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 3000;

app.get("/api/search", async (req, res) => {
  try {
    const query = (req.query.q || "").trim();

    if (!query) {
      return res.status(400).json({ error: "Missing search query" });
    }

    const response = await axios.get("https://api.pokemontcg.io/v2/cards", {
      headers: process.env.POKEMON_TCG_API_KEY
        ? { "X-Api-Key": process.env.POKEMON_TCG_API_KEY }
        : {},
      params: {
        q: `name:"${query}"`,
        pageSize: 24,
        orderBy: "set.releaseDate"
      }
    });

    const cards = (response.data.data || []).map((card) => {
      const prices = card.tcgplayer?.prices || {};
      const firstPriceType = Object.keys(prices)[0] || null;
      const tcg = firstPriceType ? prices[firstPriceType] : null;

      return {
        id: card.id,
        name: card.name || "",
        number: card.number || "",
        rarity: card.rarity || "",
        setName: card.set?.name || "",
        setSeries: card.set?.series || "",
        smallImage: card.images?.small || "",
        largeImage: card.images?.large || "",
        tcgplayerUrl: card.tcgplayer?.url || "",
        cardmarketUrl: card.cardmarket?.url || "",
        priceType: firstPriceType,
        low: tcg?.low ?? null,
        mid: tcg?.mid ?? null,
        high: tcg?.high ?? null,
        market: tcg?.market ?? null,
        updatedAt: card.tcgplayer?.updatedAt || card.cardmarket?.updatedAt || null
      };
    });

    const marketPrices = cards
      .map((c) => c.market)
      .filter((v) => typeof v === "number" && Number.isFinite(v))
      .sort((a, b) => a - b);

    let medianMarket = null;
    let lowestMarket = null;

    if (marketPrices.length > 0) {
      lowestMarket = marketPrices[0];
      const mid = Math.floor(marketPrices.length / 2);
      medianMarket =
        marketPrices.length % 2 === 0
          ? (marketPrices[mid - 1] + marketPrices[mid]) / 2
          : marketPrices[mid];
    }

    res.json({
      query,
      count: cards.length,
      lowestMarket,
      medianMarket,
      cards
    });
  } catch (error) {
    console.error(error.response?.data || error.message);
    res.status(500).json({
      error: "Failed to fetch Pokémon card data",
      details: error.response?.data || error.message
    });
  }
});

app.get('/{*splat}', (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`HighlightCollects running on http://localhost:${PORT}`);
});