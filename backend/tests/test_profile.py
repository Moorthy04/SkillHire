"""The candidate profile: links on any platform, featured work and achievements."""

from django.test import TestCase
from rest_framework.test import APIClient

from apps.accounts.models import Role, User


class CandidateProfileTest(TestCase):
    def setUp(self):
        user = User.objects.create_user(email="ria@example.com", password="Str0ng!Passw0rd", first_name="Ria",
                                        role=Role.CANDIDATE, is_email_verified=True)
        self.client = APIClient()
        self.client.force_authenticate(user)

    def patch(self, payload, code=200):
        response = self.client.patch("/api/profile/", payload, format="json")
        self.assertEqual(response.status_code, code, response.data)
        return response.data

    def test_links_accept_bare_addresses_and_drop_duplicates(self):
        data = self.patch({"links": ["github.com/ria", "https://leetcode.com/u/ria", "https://github.com/ria/", " "]})
        self.assertEqual(data["links"], ["https://github.com/ria", "https://leetcode.com/u/ria"])
        self.assertEqual(data["github_url"], "https://github.com/ria")

        errors = self.patch({"links": ["not a link"]}, 400)
        self.assertIn("links", errors["errors"])

    def test_featured_and_achievements_are_validated_and_stored(self):
        data = self.patch({
            "featured": [{"title": "LeetCode profile", "url": "leetcode.com/u/ria"}],
            "achievements": [{"kind": "certification", "title": "AWS Solutions Architect", "date": "2025-03"}],
        })
        self.assertEqual(data["featured"], [{"title": "LeetCode profile", "url": "https://leetcode.com/u/ria",
                                             "summary": ""}])
        self.assertEqual(data["achievements"][0]["kind"], "certification")
        self.assertEqual(data["achievements"][0]["issuer"], "")

        self.patch({"featured": [{"title": "No link", "url": ""}]}, 400)
        self.patch({"achievements": [{"title": "Odd date", "date": "March"}]}, 400)
        self.patch({"achievements": [{"title": "Unknown", "kind": "medal"}]}, 400)
