const locationValueMap = {
  0: "Hilltop",
  1: "Obimo",
  2: "Ikenga",
  3: "Nsukka Central",
  4: "Onuiyi",
  5: "Ede-oballa",
  6: "University Road",
  7: "Alu Udele",
  8: "Odenigbo",
};

const weatherConditionMap = {
  0: "Thunderstorm",
  1: "Windy",
  2: "Cloudy",
  3: "Rain",
  4: "Clear",
};

document.addEventListener("DOMContentLoaded", function () {
  //select the first <form> element on the page
  const logoutButton = document.getElementById("logoutBtn");
  const locationSelect = document.getElementById("Location");
  const dateInput = document.getElementById("date");
  const rainfallAmountSelect = document.getElementById("ramt");
  const infrastructuretypeSelect = document.getElementById("infrTyp");
  const rainfallDurationInput = document.getElementById("rdur");
  const responseTimeInput = document.getElementById("responsetime");
  const maintenanceStatusInput = document.getElementById("maintStatus");
  const weatherConditionInput = document.getElementById("weatherCondition");
  const form = document.getElementById("predictionForm");
  const predictsDiv = document.getElementById("predicts");

  form.addEventListener("submit", async function (e) {
    e.preventDefault(); // prevent default form submission
    const day = new Date(dateInput.value).getDate();
    const month = new Date(dateInput.value).getMonth() + 1;
    const year = new Date(dateInput.value).getFullYear();

    const locationVal = parseInt(locationSelect.value);
    const rainfallAmountVal = parseFloat(rainfallAmountSelect.value);
    const infrastructuretypeVal = parseInt(infrastructuretypeSelect.value);
    const rainfallDurationVal = parseInt(rainfallDurationInput.value);
    const responseTimeVal = parseInt(responseTimeInput.value);
    const maintenanceStatusVal = parseInt(maintenanceStatusInput.value);
    const weatherConditionVal = parseInt(weatherConditionInput.value);

    if (
      isNaN(locationVal) ||
      isNaN(rainfallAmountVal) ||
      isNaN(infrastructuretypeVal) ||
      isNaN(rainfallDurationVal) ||
      isNaN(responseTimeVal) ||
      isNaN(maintenanceStatusVal) ||
      isNaN(weatherConditionVal) ||
      isNaN(day) ||
      isNaN(month) ||
      isNaN(year)
    ) {
      alert("Please fill in all fields with valid values.");
      return;
    }

    const user = JSON.parse(localStorage.getItem("user"));

    if (!user || !user.access_token) {
      alert("Please log in to make a prediction.");
      window.location.href = "login.html";
      return;
    }

    const body = JSON.stringify({
      location: locationVal,
      rainfallMm: rainfallAmountVal,
      infrastructureType: infrastructuretypeVal,
      rainfallDurationHr: rainfallDurationVal,
      responseTimeMins: responseTimeVal,
      maintenanceStatus: maintenanceStatusVal,
      weatherCondition: weatherConditionVal,
      day,
      month,
      year,
    });

    const response = await fetch(
      "https://eedc-production.up.railway.app/predict_outage",
      {
        method: "POST",
        body,
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + user.access_token,
        },
      },
    );

    if (!response.ok) {
      const errorData = await response.json();
      alert("Error: " + (errorData.error || errorData.message));
      return;
    }

    const resultData = await response.json();

const predictionResult = document.getElementById("predictionResult");

const probability = (resultData.outageProbability * 100).toFixed(2);

if (resultData.outagePredicted === 1) {
  const duration = Number(resultData.predictedDurationMins) || 0;
  const hours = Math.floor(duration / 60);
  const minutes = Math.round(duration % 60);

  predictionResult.innerHTML = `
    <div class="result-header">
      <h3>Outage Predicted</h3>
    </div>
    <h2>${probability}%</h2>
    <p>Predicted probability of a power outage</p>
    <div class="result-duration">
      <strong>Estimated outage duration</strong>
      <p>${hours} hours ${minutes} minutes</p>
    </div>
    <small>This is an ML-generated estimate, not a confirmed outage announcement.</small>
  `;
} else {
  predictionResult.innerHTML = `
    <div class="result-header">
      <h3>No Outage Predicted</h3>
    </div>
    <h2>${probability}%</h2>
    <p>Predicted probability of a power outage</p>
    <div class="result-duration">
      <strong>Estimated outage duration</strong>
      <p>Not applicable — no outage was predicted.</p>
    </div>
    <small>This prediction does not guarantee uninterrupted electricity supply.</small>
  `;
}

predictionResult.hidden = false;

fetchPredictions();
  });  

const fetchPredictions = async () => {
  const user = JSON.parse(localStorage.getItem("user"));

  if (!user || !user.access_token) {
    return;
  }

  // Show loading state and clear previously displayed history
  predictsDiv.innerHTML =
    "<p id='predictionsLoadingIndicator'>Loading predictions...</p>";

  try {
    const response = await fetch(
      "https://eedc-production.up.railway.app/recent_predictions",
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + user.access_token,
        },
      },
    );

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(
        "Failed to fetch recent predictions: " +
          (errorData.msg || errorData.error || errorData.message),
      );
    }

    const predictionsData = await response.json();

    // Clear loading message and previous results
    predictsDiv.innerHTML = "";

    if (!predictionsData.histories || predictionsData.histories.length === 0) {
      predictsDiv.innerHTML = "<p>No recent predictions found.</p>";
      return;
    }

    const predictionsContainer = document.createElement("div");

    predictionsData.histories.forEach((prediction) => {
      const locationName =
        locationValueMap[prediction.location.toString()] ||
        "Unknown Location";

      const weatherCondition =
        weatherConditionMap[prediction.weather_condition] ||
        "Unknown Condition";

      let outageOccurrence;

      if (prediction.outage == 1) {
        const totalMinutes = Math.round(
          Number(prediction.outage_duration) || 0
        );

        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;

        let durationText = "";

        if (hours > 0 && minutes > 0) {
          durationText = `${hours} hours ${minutes} minutes`;
        } else if (hours > 0) {
          durationText = `${hours} hours`;
        } else {
          durationText = `${minutes} minutes`;
        }

        outageOccurrence = `- Power Outage (${durationText})`;
      } else {
        outageOccurrence = "- No Power Outage";
      }

      const predictionDiv = document.createElement("div");
predictionDiv.classList.add("prediction-item");

      predictionDiv.innerHTML = `
        <h4>${locationName}</h4>
        <p>${weatherCondition} ${outageOccurrence}</p>
      `;

      predictionsContainer.appendChild(predictionDiv);
    });

    predictsDiv.appendChild(predictionsContainer);

  } catch (error) {
    console.error("Error fetching recent predictions:", error);
    predictsDiv.innerHTML = "<p>Error loading recent predictions.</p>";
    alert(error.message || error);
  }
};


  fetchPredictions();

  logoutButton.addEventListener("click", function () {
    localStorage.removeItem("user");
    alert("You have been logged out.");
    window.location.href = "login.html";
  });
});
