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
    const durationMessage = `It will last for ${
      resultData.predictedDurationMins || 0
    } minutes.`;
    const message =
      resultData.outageProbability != 0
        ? `There is a ${(resultData.outageProbability * 100).toFixed(
            2,
          )}% chance that there will ${
            resultData.outagePredicted == 0 ? "not " : ""
          }be a power outage. ${
            resultData.outagePredicted == 1 ? durationMessage : ""
          }`
        : "There will not be a power outage.";

    alert(message);
    predictsDiv.innerHTML = "<p id='predictionsLoadingIndicator'>Loading..</p>";
    fetchPredictions();
  });

  const fetchPredictions = async () => {
    const loadingIndicator = document.getElementById(
      "predictionsLoadingIndicator",
    );
    const user = JSON.parse(localStorage.getItem("user"));

    if (!user || !user.access_token) {
      return;
    }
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
      loadingIndicator.style.display = "none";

      const predictionsContainer = document.createElement("div");

      if (predictionsData.histories.length == 0) {
        predictionsContainer.innerHTML = "<p>No recent predictions found.</p>";
        predictsDiv.appendChild(predictionsContainer);
        return;
      }

      predictionsData.histories.forEach((prediction) => {
        const locationName =
          locationValueMap[prediction.location.toString()] ||
          "Unknown Location";
        const weatherCondition =
          weatherConditionMap[prediction.weather_condition] ||
          "Unknown Condition";
        const outageOccurence =
          prediction.outage == 1
            ? `- Power Outage(${prediction.outage_duration} mins)`
            : " - No Power Outage";
        const predictionDiv = document.createElement("div");
        predictionDiv.innerHTML = `
          <h4>${locationName}</h4>
          <p>${weatherCondition + " " + outageOccurence} </p>
        `;
        predictionsContainer.appendChild(predictionDiv);
      });

      predictsDiv.appendChild(predictionsContainer);
    } catch (error) {
      console.error("Error fetching recent predictions:", error);
      alert(error.message || error);
      loadingIndicator.style.display = "none";
      predictsDiv.innerHTML = "<p>Error loading recent predictions.</p>";
    }
  };

  fetchPredictions();

  logoutButton.addEventListener("click", function () {
    localStorage.removeItem("user");
    alert("You have been logged out.");
    window.location.href = "login.html";
  });
});
