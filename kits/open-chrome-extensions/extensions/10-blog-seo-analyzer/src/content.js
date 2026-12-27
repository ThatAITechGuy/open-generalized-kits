// Blog SEO Analyzer — Content Script
// Parses page DOM for SEO analysis. All checks are pure JavaScript.

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "analyze-page") {
    const results = analyzePage();
    sendResponse(results);
  }
});

function analyzePage() {
  const results = { checks: [], score: 0, url: window.location.href };
  let totalPoints = 0;
  let earnedPoints = 0;

  // 1. Title tag
  const title = document.title || "";
  const titleScore = (title.length >= 30 && title.length <= 60) ? 10 : (title.length > 0 ? 5 : 0);
  results.checks.push({
    name: "Title Tag",
    value: title,
    detail: `${title.length} characters (ideal: 30-60)`,
    score: titleScore,
    maxScore: 10,
    suggestion: title.length === 0 ? "Add a title tag" :
      title.length < 30 ? "Title is too short — aim for 30-60 characters" :
      title.length > 60 ? "Title is too long — search engines may truncate it" : null
  });
  totalPoints += 10;
  earnedPoints += titleScore;

  // 2. Meta description
  const metaDesc = document.querySelector('meta[name="description"]')?.content || "";
  const metaScore = (metaDesc.length >= 120 && metaDesc.length <= 160) ? 10 :
    (metaDesc.length > 0 ? 5 : 0);
  results.checks.push({
    name: "Meta Description",
    value: metaDesc.substring(0, 200),
    detail: metaDesc.length === 0 ? "Missing" : `${metaDesc.length} characters (ideal: 120-160)`,
    score: metaScore,
    maxScore: 10,
    suggestion: metaDesc.length === 0 ? "Add a meta description" :
      metaDesc.length < 120 ? "Meta description is too short" :
      metaDesc.length > 160 ? "Meta description may be truncated in search results" : null
  });
  totalPoints += 10;
  earnedPoints += metaScore;

  // 3. Heading structure
  const headings = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")];
  const h1s = headings.filter(h => h.tagName === "H1");
  const h1Score = h1s.length === 1 ? 10 : (h1s.length > 0 ? 5 : 0);
  results.checks.push({
    name: "H1 Heading",
    value: h1s.map(h => h.textContent.trim()).join(", ") || "None found",
    detail: `${h1s.length} H1 tag(s) found (ideal: exactly 1)`,
    score: h1Score,
    maxScore: 10,
    suggestion: h1s.length === 0 ? "Add one H1 heading" :
      h1s.length > 1 ? "Use only one H1 tag per page" : null
  });
  totalPoints += 10;
  earnedPoints += h1Score;

  const headingScore = headings.length >= 3 ? 5 : (headings.length > 0 ? 3 : 0);
  results.checks.push({
    name: "Heading Structure",
    value: headings.map(h => h.tagName).join(", "),
    detail: `${headings.length} total headings`,
    score: headingScore,
    maxScore: 5,
    suggestion: headings.length < 3 ? "Add more subheadings (H2, H3) to improve structure" : null
  });
  totalPoints += 5;
  earnedPoints += headingScore;

  // 4. Word count & readability
  const bodyText = document.body?.innerText || "";
  const words = bodyText.split(/\s+/).filter(w => w.length > 0);
  const wordCount = words.length;
  const wordScore = wordCount >= 300 ? 10 : (wordCount >= 100 ? 5 : 2);
  results.checks.push({
    name: "Word Count",
    value: `${wordCount} words`,
    detail: wordCount < 300 ? "Thin content — aim for 300+ words" : "Good content length",
    score: wordScore,
    maxScore: 10,
    suggestion: wordCount < 300 ? "Add more content — pages under 300 words rarely rank well" : null
  });
  totalPoints += 10;
  earnedPoints += wordScore;

  // Readability (Flesch-Kincaid)
  const sentences = bodyText.split(/[.!?]+/).filter(s => s.trim().length > 0);
  const syllables = words.reduce((sum, w) => sum + countSyllables(w), 0);
  const fleschScore = sentences.length > 0 ?
    206.835 - 1.015 * (wordCount / sentences.length) - 84.6 * (syllables / wordCount) : 0;
  const readScore = (fleschScore >= 60 && fleschScore <= 80) ? 10 :
    (fleschScore >= 30 ? 5 : 2);
  results.checks.push({
    name: "Readability",
    value: `Flesch Score: ${Math.round(fleschScore)} (${fleschGrade(fleschScore)})`,
    detail: `Avg ${Math.round(wordCount / Math.max(sentences.length, 1))} words/sentence`,
    score: readScore,
    maxScore: 10,
    suggestion: fleschScore < 30 ? "Content is very difficult to read — simplify sentences" :
      fleschScore < 60 ? "Consider simplifying for a wider audience" : null
  });
  totalPoints += 10;
  earnedPoints += readScore;

  // 5. Images
  const images = [...document.querySelectorAll("img")];
  const missingAlt = images.filter(img => !img.alt || img.alt.trim() === "");
  const imgScore = images.length === 0 ? 5 :
    (missingAlt.length === 0 ? 10 : Math.round(10 * (1 - missingAlt.length / images.length)));
  results.checks.push({
    name: "Image Alt Text",
    value: `${images.length} images, ${missingAlt.length} missing alt`,
    detail: images.length === 0 ? "No images found — consider adding visuals" :
      `${Math.round(((images.length - missingAlt.length) / images.length) * 100)}% have alt text`,
    score: imgScore,
    maxScore: 10,
    suggestion: missingAlt.length > 0 ? `Add alt text to ${missingAlt.length} image(s)` :
      images.length === 0 ? "Add images to improve engagement" : null
  });
  totalPoints += 10;
  earnedPoints += imgScore;

  // 6. Links
  const links = [...document.querySelectorAll("a[href]")];
  const hostname = window.location.hostname;
  const internal = links.filter(a => {
    try { return new URL(a.href).hostname === hostname; } catch { return false; }
  });
  const external = links.filter(a => {
    try { return new URL(a.href).hostname !== hostname; } catch { return false; }
  });
  const linkScore = (internal.length >= 2 && external.length >= 1) ? 10 :
    (links.length > 0 ? 5 : 0);
  results.checks.push({
    name: "Links",
    value: `${internal.length} internal, ${external.length} external`,
    detail: `${links.length} total links`,
    score: linkScore,
    maxScore: 10,
    suggestion: internal.length < 2 ? "Add more internal links to other pages on your site" :
      external.length === 0 ? "Add at least one external link to a credible source" : null
  });
  totalPoints += 10;
  earnedPoints += linkScore;

  // 7. Open Graph tags
  const ogTitle = document.querySelector('meta[property="og:title"]')?.content;
  const ogDesc = document.querySelector('meta[property="og:description"]')?.content;
  const ogImage = document.querySelector('meta[property="og:image"]')?.content;
  const ogScore = [ogTitle, ogDesc, ogImage].filter(Boolean).length >= 2 ? 5 : 0;
  results.checks.push({
    name: "Open Graph Tags",
    value: `Title: ${ogTitle ? "Yes" : "No"} | Desc: ${ogDesc ? "Yes" : "No"} | Image: ${ogImage ? "Yes" : "No"}`,
    detail: ogScore > 0 ? "Good social sharing metadata" : "Missing Open Graph tags",
    score: ogScore,
    maxScore: 5,
    suggestion: ogScore === 0 ? "Add og:title, og:description, and og:image for better social sharing" : null
  });
  totalPoints += 5;
  earnedPoints += ogScore;

  // Calculate overall score
  results.score = Math.round((earnedPoints / totalPoints) * 100);
  results.totalPoints = totalPoints;
  results.earnedPoints = earnedPoints;
  results.wordCount = wordCount;
  results.readTime = `${Math.ceil(wordCount / 200)} min`;

  return results;
}

function countSyllables(word) {
  word = word.toLowerCase().replace(/[^a-z]/g, "");
  if (word.length <= 3) return 1;
  word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "");
  word = word.replace(/^y/, "");
  const matches = word.match(/[aeiouy]{1,2}/g);
  return matches ? matches.length : 1;
}

function fleschGrade(score) {
  if (score >= 90) return "Very Easy (5th grade)";
  if (score >= 80) return "Easy (6th grade)";
  if (score >= 70) return "Fairly Easy (7th grade)";
  if (score >= 60) return "Standard (8th-9th grade)";
  if (score >= 50) return "Fairly Difficult (10th-12th)";
  if (score >= 30) return "Difficult (College)";
  return "Very Difficult (Graduate)";
}
