using FoodHub.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FoodHub.Infrastructure.Persistence.Configurations;

public class ReviewConfiguration : IEntityTypeConfiguration<Review>
{
    public void Configure(EntityTypeBuilder<Review> b)
    {
        b.ToTable("reviews", t =>
        {
            t.HasCheckConstraint(
                "CK_reviews_RestaurantRating",
                $"\"RestaurantRating\" >= {Review.MinRating} AND \"RestaurantRating\" <= {Review.MaxRating}");
            t.HasCheckConstraint(
                "CK_reviews_ShipperRating",
                $"\"ShipperRating\" IS NULL OR (\"ShipperRating\" >= {Review.MinRating} AND \"ShipperRating\" <= {Review.MaxRating})");
        });

        b.HasKey(x => x.Id);

        b.Property(x => x.OrderId).IsRequired();
        b.Property(x => x.CustomerId).IsRequired();
        b.Property(x => x.RestaurantId).IsRequired();
        b.Property(x => x.ShipperId);

        b.Property(x => x.RestaurantRating).IsRequired();
        b.Property(x => x.RestaurantComment).HasMaxLength(Review.MaxCommentLength);
        b.Property(x => x.ShipperRating);
        b.Property(x => x.ShipperComment).HasMaxLength(Review.MaxCommentLength);
        b.Property(x => x.CreatedAtUtc).IsRequired();

        // Mỗi đơn hàng chỉ được đánh giá tối đa một lần ở mức CSDL
        b.HasIndex(x => x.OrderId).IsUnique();
        b.HasIndex(x => x.CustomerId);
        b.HasIndex(x => x.RestaurantId);
        b.HasIndex(x => x.ShipperId);

        b.HasOne<Order>().WithMany().HasForeignKey(x => x.OrderId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne<User>().WithMany().HasForeignKey(x => x.CustomerId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Restaurant>().WithMany().HasForeignKey(x => x.RestaurantId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Shipper>().WithMany().HasForeignKey(x => x.ShipperId).OnDelete(DeleteBehavior.SetNull);
    }
}
